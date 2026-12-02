# Friendvent — Technical Architecture

- **Status:** Accepted
- **Date:** 2026-12-02
- **Supersedes:** the previously proposed Next.js + Supabase architecture
- **Owners:** Friendvent engineering

## 1. Decision summary

Friendvent is a **Cloudflare-first** application:

- Next.js 16 + React 19 + TypeScript for the UI, deployed to **Cloudflare Workers** through the **OpenNext Cloudflare adapter**.
- **Cloudflare D1** as the only application database.
- **Cloudflare Turnstile** for bot protection.
- **Workers Rate Limiting** bindings for abuse control.
- **Cloudflare Web Analytics** on public, non-sensitive marketing pages only.
- **Cloudflare DNS/CDN** in front of the Worker.
- No Supabase, no external auth, no external analytics.
- No R2, KV, Queues, Durable Objects, or Cron Triggers in the MVP. Each is deliberately avoided because D1 plus request-time computation covers the requirement.

The runtime decision is recorded in [ADR 0002](adr/0002-opennext-over-vinext.md). The short version: OpenNext is stable and feature-complete; vinext is Cloudflare's new recommended path but is explicitly beta, so it is not the right foundation for a security-sensitive MVP. We will re-evaluate vinext when it leaves beta.

## 2. Product baseline carried forward

The reset changes infrastructure, not product behavior. The MVP baseline used by this architecture is:

1. A host creates a calendar without registering an account.
2. The host configures a title, optional description, timezone, start date, and a number of days (1–31; 24 is the default).
3. The host receives a private management link and a shareable contributor invite link.
4. Friends join through the invite link, choose a display name, and claim a day.
5. Each day holds at most one message. Contributors can edit their own message until that day unlocks.
6. A message becomes readable only on/after its unlock date in the calendar's timezone. The check is performed on the server; the client clock is never trusted.
7. Visitors with the calendar link can read unlocked messages without an account. Locked content is never sent to the browser.
8. The host can see all messages, rotate the invite link, edit calendar metadata, and archive the calendar.
9. Anonymous ownership and contributor authorization are capability-based. There are no passwords, email accounts, OAuth providers, or user profiles.

Assumptions that are intentionally explicit because the earlier product notes are not in the repository:

- Messages are text-only in the MVP. No image upload, therefore no R2.
- One message per day, but a contributor may claim more than one day. The host may also write into open days.
- The calendar link is itself a capability; calendars are not listed or searchable.
- There is no password recovery. The management link is the recovery mechanism; losing it means losing management access.
- No email delivery. Links are copied and shared by the host through their own channel.

If any of these assumptions conflicts with a previously confirmed product decision, the product requirement wins and the affected section of this document must be revised before implementation of that feature.

## 3. System context

```mermaid
flowchart LR
    subgraph Browser
        UI[Next.js client UI]
        TS[Turnstile widget]
    end

    subgraph Cloudflare
        DNS[DNS + CDN]
        W[Worker: OpenNext runtime]
        A[Static Assets]
        D1[(D1 database)]
        RL[Rate Limiting bindings]
        WA[Web Analytics]
        TSV[Turnstile siteverify]
        LOG[Workers Logs - sanitized]
    end

    UI -->|HTTPS| DNS --> W
    DNS --> A
    W --> D1
    W --> RL
    W --> TSV
    UI -.->|landing page beacon only| WA
    TS -->|challenge| TSV
    W --> LOG
```

Request path:

1. Cloudflare DNS terminates TLS and forwards to the Worker.
2. Immutable `_next/static` files and other build assets are served directly from Workers Static Assets (no Worker CPU).
3. HTML, route handlers, and dynamic routes run in the Worker through the OpenNext-generated entry point.
4. Server code accesses D1 through the `DB` binding, Turnstile through `fetch`, and rate limit counters through bindings.
5. Turnstile siteverify is the only third-party runtime call.

## 4. Stack

| Concern | Technology | Notes |
| --- | --- | --- |
| Language | TypeScript 5.9 | `strict` mode |
| UI framework | React 19.3 | Client components for interactive screens |
| Full-stack framework | Next.js 16.4 (App Router) | Route Handlers for the API; no Server Actions in MVP |
| Runtime | Cloudflare Workers | `nodejs_compat`; no Edge runtime directives |
| Adapter | `@opennextjs/cloudflare` 1.20.x | Stable 1.x; see [risk assessment](07-risks-and-compatibility.md) |
| Database | Cloudflare D1 (SQLite) | One production database, `DB` binding |
| Static delivery | Workers Static Assets | Free and unlimited requests |
| Bot protection | Turnstile | Managed widget; server-side siteverify |
| Rate limiting | Workers Rate Limiting bindings | Approximate, per-location; free plan |
| Analytics | Cloudflare Web Analytics | Landing page only; no app paths or query strings |
| Schema changes | Wrangler D1 migrations | Forward-only SQL files |
| CI/CD | Workers Builds | Linux build environment, 3,000 free minutes/month |
| Local development | `next dev` + Wrangler local D1 | OpenNext preview needs Linux/WSL2 or Node 22.12+ |

## 5. Rendering and CPU strategy

The Workers Free plan allows **10 ms CPU per request** and 100,000 requests/day. Cloudflare's own limits documentation notes that SSR and authentication-heavy workloads commonly use 10–20 ms, so a conventional server-rendered Next.js application is a poor fit for the free tier.

Friendvent therefore uses a **static shell + server API** model:

- Marketing/landing and form pages are pre-rendered as static assets where possible.
- Calendar data, owner data, and contributor data are fetched by client components from `/api/*`.
- All security decisions happen in the API route handlers. Client rendering is a delivery choice, not a trust boundary.
- No ISR, PPR, Cache Components, image optimization, or background revalidation is used.
- `open-next.config.ts` uses the default OpenNext config with no incremental cache; prerendered routes are served from Workers Static Assets and dynamic API routes need no cache. No R2 or KV is provisioned.
- The public calendar route `/c/[publicId]` is a thin dynamic shell because the id is arbitrary. If it becomes a CPU hotspot, the documented fallback is a rewrite to a static shell with the id in the fragment or query.

This keeps normal API requests to a few D1 reads and a small JSON serialization. It does not eliminate the 10 ms cold-start risk; see [risk R-01](07-risks-and-compatibility.md#5-risk-register).

## 6. Data and ownership model

D1 stores only what the product needs:

- **calendars** — public identity, host display name, timezone, dates, status, hashed owner and invite tokens.
- **calendar_days** — one row per day, with the precomputed civil unlock date.
- **contributors** — per-calendar membership, display name, hashed contributor token.
- **messages** — one row per claimed day, body, author snapshot, timestamps.

There is no user table and no email address. A "user" is a bearer capability:

- The host owns a calendar through a 256-bit owner token stored only as a SHA-256 hash.
- A contributor is authorized by a 256-bit token issued at join time, also stored only as a hash.
- The invite token grants permission to join a specific calendar; rotating it invalidates new joins but not existing contributors.

Tokens are delivered to browsers as `HttpOnly` cookies. Recovery links point to a dedicated `/claim` page and carry the raw token in the URL fragment, so it is not sent in HTTP request lines or logs; first-party JavaScript exchanges it for a cookie and clears the fragment. The claim page loads no analytics or other third-party scripts. See [authentication and security](04-authentication-and-security.md).

## 7. Core request flows

### 7.1 Create a calendar

1. Client submits title, timezone, start date, day count, host name, and a Turnstile token.
2. Server checks Origin/CSRF, rate limit, and Turnstile (action + hostname).
3. Server generates calendar id, public id, owner token, invite token, and 24-ish day rows.
4. A single D1 `batch()` inserts the calendar and all days atomically.
5. Server sets the owner cookie and returns the public link and a one-time owner recovery link.
6. No raw token is stored in D1 or logs.

### 7.2 Join through an invite

1. Host shares a `/claim#join=<token>` link containing the invite token in the URL fragment.
2. First-party client posts the token to `/api/auth/invite`; server verifies the hash, sets a short-lived invite cookie, and returns calendar metadata.
3. The join form submits display name + Turnstile.
4. Server verifies the invite cookie, Turnstile, rate limit, contributor cap, and name uniqueness in one guarded D1 insert.
5. Server sets the contributor cookie and returns a one-time contributor recovery link.

### 7.3 Claim and submit a message

1. Contributor selects an open future day and writes the message.
2. Server verifies the contributor cookie, rate limit, Turnstile, calendar status, day ownership, and that the day is still locked.
3. A single guarded `INSERT ... SELECT ... ON CONFLICT DO NOTHING RETURNING` claims the day atomically. The unique constraint on `calendar_day_id` makes concurrent claims safe.
4. All raw input is validated with Zod and bounded by database `CHECK` constraints.
5. Editing is a guarded `UPDATE` that requires the same contributor and an unlock date strictly in the future.

### 7.4 Public daily view

1. Client requests `/api/calendars/[publicId]`.
2. Server computes "today" in the calendar's IANA timezone.
3. The API returns day metadata for all days, but message bodies only for rows whose `unlock_date <= today`. Locked rows never leave D1.
4. Responses are `no-store`; there is no shared cache of private content.

### 7.5 Owner view

1. Owner cookie is hashed and matched against `calendars.owner_token_hash`.
2. Owner endpoints return all days, messages, and contributor display names for that calendar only.
3. Authorization is derived from the cookie; a calendar id supplied by the client is never sufficient.

## 8. Why the other Cloudflare primitives are absent

| Primitive | Decision | Reason |
| --- | --- | --- |
| KV | Not used | No session store, cache, or temporary state is needed. Rate-limit binding replaces KV counters. KV is eventually consistent and adds a second data store. |
| R2 | Not used | Text-only messages. No uploads, exports, or ISR cache. Revisit only if images are added. |
| Queues | Not used | No background jobs. Turnstile verification is synchronous and fast. |
| Durable Objects | Not used | D1's single-writer transactions and `batch()` are sufficient for the write volume. Rate limiting is approximate by design. |
| Cron Triggers | Not used | Daily unlock is computed per request from `unlock_date`; no scheduled mutation is needed. |
| Cloudflare Images | Not used | No `next/image` runtime optimization in the MVP. |
| Email providers | Not used | Links are shared by the host. No email addresses are collected. |

This keeps the data plane to one stateful service (D1) and one external verifier (Turnstile).

## 9. Environments

| Environment | Worker | D1 | Turnstile | Purpose |
| --- | --- | --- | --- | --- |
| Local | `next dev` / `opennextjs-cloudflare preview` | Local Miniflare SQLite | Test keys | Feature development |
| Preview (optional) | Workers preview URL | Separate preview DB or local snapshot | Test keys | PR review |
| Production | `friendvent` Worker | `friendvent-db` | Production widget | Public use |

Production deploys from Workers Builds on Linux. Native Windows OpenNext builds are not reliable and are not part of the supported workflow. See [deployment](05-deployment-and-environments.md).

## 10. Operational and privacy posture

- No third-party analytics or error tracking SDKs.
- Cloudflare Web Analytics is loaded only on the landing page. App routes, calendar ids, invite tokens, and message content are never sent to it.
- Workers Logs are enabled for operational errors but application code logs only route name, status, duration, and error code. Bodies, names, tokens, and IPs are not logged. Automatic invocation logs and traces are disabled, and query strings are redacted.
- API responses use `Cache-Control: no-store`.
- Security headers (CSP, frame-ancestors, nosniff, referrer policy, permissions policy) are set for both Next-rendered and static responses.
- D1 data is encrypted at rest by Cloudflare; TLS protects transit. This is not end-to-end encryption: the server must read message bodies to enforce unlock dates.

## 11. Architecture decisions

| ADR | Decision |
| --- | --- |
| [0001](adr/0001-cloudflare-first-architecture.md) | Cloudflare is the primary infrastructure provider; Supabase is removed. |
| [0002](adr/0002-opennext-over-vinext.md) | Use OpenNext Cloudflare adapter, not beta vinext, for the MVP. |
| [0003](adr/0003-anonymous-capability-auth.md) | Anonymous capability tokens replace traditional accounts. |

## 12. Non-goals for the MVP

- Search, discovery, or a public calendar directory.
- Native mobile apps, push notifications, or email reminders.
- Image/video messages, reactions, comments, or chat.
- Multi-host collaboration or organization accounts.
- Paid plans, billing, or subscriptions.
- End-to-end encryption.

Each of these would add a resource (R2, Queues, Cron, external email) or a trust model that is out of scope for the free-tier MVP.
