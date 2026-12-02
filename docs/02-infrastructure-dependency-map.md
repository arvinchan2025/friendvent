# Friendvent — Infrastructure Dependency Map

- **Status:** Accepted
- **Date:** 2026-12-02
- **Related:** [Architecture](01-architecture.md) · [Cost analysis](06-free-tier-and-cost-analysis.md)

## 1. Runtime topology

```mermaid
flowchart TB
    subgraph Client
        B[Browser]
    end

    subgraph "Cloudflare edge"
        DNS[DNS / TLS / CDN]
        SA[Workers Static Assets]
        WK[Worker friendvent<br/>OpenNext runtime]
        RL[Rate Limiting bindings<br/>RL_CREATE, RL_JOIN, RL_WRITE, RL_AUTH]
        D1[(D1 friendvent-db)]
        LOG[Workers Logs<br/>sanitized]
        WA[Web Analytics<br/>public landing only]
    end

    subgraph "Cloudflare challenge platform"
        TS[Turnstile]
    end

    B -->|HTTPS| DNS
    DNS -->|static assets| SA
    DNS -->|HTML + /api/*| WK
    WK -->|D1 binding| D1
    WK -->|binding| RL
    WK -->|POST siteverify| TS
    WK -->|console errors only| LOG
    B -.->|beacon on / only| WA
    B -.->|widget script| TS
```

## 2. Runtime dependency inventory

| ID | Dependency | Type / binding | Plan | Used by | Criticality | If unavailable |
| --- | --- | --- | --- | --- | --- | --- |
| D-01 | Cloudflare DNS + TLS + CDN | Zone / Worker route | Free | All traffic | Critical | Site unreachable; no origin fallback exists |
| D-02 | Cloudflare Workers | Runtime | Free (100k req/day, 10 ms CPU) | HTML shells, `/api/*` | Critical | 1027 after daily quota; 1102 on CPU exhaustion |
| D-03 | Workers Static Assets | `ASSETS` binding | Free, unlimited requests | JS/CSS/fonts/static HTML | High | UI cannot load; API could still respond |
| D-04 | D1 | `DB` binding | Free (5M reads/day, 100k writes/day, 500 MB/db) | All product data | Critical | Reads/writes fail; no secondary datastore |
| D-05 | Turnstile siteverify | HTTPS `fetch` | Free | Create, join, message submit | High | Protected writes fail closed; reads still work |
| D-06 | Workers Rate Limiting | `RL_*` bindings | Free | Abuse control | Medium | Fail closed on bindings that throw; Turnstile remains |
| D-07 | Cloudflare Web Analytics | Beacon script | Free | Landing page only | None | No analytics; product unaffected |
| D-08 | Workers Logs | Observability | Free 0.5 GB/day ingestion | Error diagnosis | Low | No production logs; product unaffected |
| D-09 | Workers Builds | CI/CD | Free 3,000 min/month | Production deploys | Medium | Manual Linux/WSL deploy required |
| D-10 | npm registry | Build-time | Free | Dependencies | Low | Builds cannot run; deployed Worker unaffected |

No runtime dependency exists on R2, KV, Queues, Durable Objects, Cron Triggers, Supabase, Auth0/Clerk, Stripe, Google Analytics, or an email provider.

## 3. Build and deployment dependency chain

```mermaid
flowchart LR
    SRC[Git repository] --> WB[Workers Builds<br/>Linux, Node 22]
    WB --> NPM[npm install]
    NPM --> NEXT[next build]
    NEXT --> OPN[opennextjs-cloudflare build]
    OPN --> ART[.open-next/worker.js + assets]
    ART --> DEP[wrangler deploy]
    DEP --> WK[Cloudflare Worker]
    MIG[migrations/*.sql] -->|manual gate| D1[(D1)]
    DEP --> WK
    WK --> D1
```

| Stage | Depends on | Failure symptom | Mitigation |
| --- | --- | --- | --- |
| Source checkout | GitHub/GitLab | Build does not start | Local git bundle + manual deploy |
| Install | npm registry | Build fails at install | `npm ci` with lockfile; retry |
| Next build | Node 22.12+, dependencies | Type/lint/build error | `npm run typecheck`, tests, lockfile |
| OpenNext build | Linux build env, Next output | Adapter error | Run in Workers Builds or WSL2; pinned versions |
| D1 migration | Cloudflare API token with D1 edit | Schema mismatch / 500s | Run as explicit pre-deploy gate; never auto-run in build |
| Deploy | Wrangler auth, Worker quota | Old version stays live | Version rollback; see deployment runbook |
| Turnstile config | Widget hostnames | All protected writes fail | Add workers.dev and custom domain hostnames |

## 4. Data flow map

| Flow | Source | Destination | Data crossing | Sensitive? | Retention |
| --- | --- | --- | --- | --- | --- |
| Page/asset request | Browser | Workers / Static Assets | URL, headers | Calendar public id in path | Edge logs per Cloudflare defaults |
| Create calendar | Browser | Worker → D1 | Title, host name, dates, Turnstile token | Turnstile token short-lived | D1 until delete/archive |
| Token exchange | Browser | Worker → D1 | Raw capability token in POST body | **Yes** | Never stored raw; hash only |
| Join | Browser | Worker → D1 | Display name, invite cookie, Turnstile token | Invite capability | Contributor row until deletion |
| Submit message | Browser | Worker → D1 | Message body, Turnstile token | **Yes** | Until calendar deletion |
| Public read | Browser | Worker → D1 | Calendar public id; unlocked messages return | Public link capability | No server cache |
| Owner read | Browser | Worker → D1 | Owner cookie; all messages return | **Yes** | No server cache |
| Siteverify | Worker | `challenges.cloudflare.com` | Turnstile token, secret, remote IP | Secret + IP | Per Cloudflare Turnstile policy |
| Analytics | Browser | Cloudflare Web Analytics | Landing page path, referrer, device class, country | No tokens/messages; app pages excluded | Per Cloudflare Web Analytics |
| Logs | Worker | Workers Logs | Route, status, duration, error code | No bodies/tokens/names/IPs | 7 days free (0.5 GB/day) |

## 5. Trust boundaries

| Boundary | What crosses | Control |
| --- | --- | --- |
| Browser → Worker | Untrusted JSON, cookies, Turnstile token | Zod validation, Origin check, cookie auth, rate limit, Turnstile |
| Worker → D1 | Parameterized SQL | Prepared statements; no string interpolation |
| Worker → Turnstile | Siteverify request | Secret in Worker secret; fail closed |
| Worker → Workers Logs | Diagnostic fields | Central logger allowlist; no private content |
| Browser → Web Analytics | Landing page metadata | Beacon only on `/`; CSP allowlist |
| Host → friends | Capability links | Raw token in fragment; TLS; one-time display |

## 6. Resource provisioning order

1. Cloudflare account and Workers Free plan (no payment method required).
2. Create D1 database `friendvent-db`; copy its id into `wrangler.jsonc`.
3. Create a Turnstile widget; add `localhost`, the `workers.dev` hostname, and any custom domain.
4. Store `TURNSTILE_SECRET_KEY` with `wrangler secret put`.
5. Set `NEXT_PUBLIC_TURNSTILE_SITE_KEY` in the build environment.
6. Connect the repository to Workers Builds (or deploy from WSL2/Linux).
7. Apply D1 migrations **before** the first deploy.
8. Deploy and verify `/api/health`.
9. Enable Web Analytics only if a landing-page beacon token is configured.

No step creates a paid resource. No step creates R2, KV, Queues, Durable Objects, or Cron Triggers.

## 7. Failure and degradation matrix

| Failure | User impact | Automatic behavior | Operator action |
| --- | --- | --- | --- |
| D1 daily read limit | Reads fail | API returns 503; UI shows retry | Wait for 00:00 UTC; review traffic; request approval before paid plan |
| D1 write limit | Creates/edits fail | API returns 503; no partial writes | Wait for reset; investigate abuse |
| D1 database 500 MB | Writes fail | Reads continue | Archive/delete old calendars; storage is far below limit in MVP |
| Workers daily 100k requests | Worker returns 1027 | Static assets may still serve if route mode is fail open | Investigate; request approval before paid plan |
| Free CPU 10 ms exceeded | 1102 error | API pages fail for that invocation | Measure; reduce work; request approval before Workers Paid |
| Turnstile outage | Protected writes fail closed | Create/join/submit return 503 | Reads continue; retry; never bypass verification |
| Rate limit binding error | Request rejected | 429/503 | Short retry; binding is approximate by design |
| Bad deploy | Site/API error | Previous version can be rolled back | `wrangler versions`/rollback runbook |
| Lost owner link | Host cannot manage | None | No recovery by design; document loudly in UI |
| Lost contributor link | Contributor cannot edit | Invite link can be reused to join again | Host can share invite; duplicate-name constraint applies |

## 8. Cost guardrails

- Workers Free cannot auto-upgrade to Paid. Creating a paid plan requires explicit account action.
- No payment method is needed for D1, Turnstile, Workers Builds, Workers Logs, or Web Analytics at the expected volume.
- D1, Workers, and Workers Logs have hard free-plan stops rather than surprise overage billing.
- A Cloudflare billing alert is recommended at $0.01 so any accidental resource creation is noticed immediately.
- Any proposal to add R2, KV, Queues, Durable Objects, Cron Triggers, Workers Paid, or a custom domain purchase is a decision gate requiring user approval.
