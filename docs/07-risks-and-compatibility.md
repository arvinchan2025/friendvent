# Friendvent — Technical Risks and Compatibility Assessment

- **Status:** Accepted
- **Date:** 2026-12-02
- **Decision under review:** vinext vs OpenNext Cloudflare adapter
- **Versions assessed:** Next.js 16.4.6, `@opennextjs/cloudflare` 1.20.19, `vinext` 1.4.7, Wrangler 4.170.0, Node.js 22.12+

## 1. Executive summary

| Question | Answer |
| --- | --- |
| Which Next.js deployment path? | **OpenNext Cloudflare adapter** |
| Why not vinext? | It is explicitly **beta**, reimplements the Next.js API surface, has documented compatibility gaps, and is not the right risk profile for a security-sensitive messaging product. |
| Is OpenNext still supported? | Yes. It is stable at 1.20.x and supports current Next.js 16.4.5+. Cloudflare now frames it as the maintenance path for existing apps, which is a watch item. |
| Biggest technical risk | **Workers Free 10 ms CPU per request** with a Next.js server runtime |
| Biggest operational risk | Native Windows OpenNext builds are unreliable; use Workers Builds/Linux |
| Migration exit | Re-evaluate vinext at GA; fallback to static Next.js export + a lightweight API Worker if needed |

## 2. Evaluation method

Criteria are weighted for a small, security-sensitive MVP that must run on the Cloudflare free tier. Scores are 1 (poor) to 5 (excellent).

| Criterion | Weight | What it measures |
| --- | --- | --- |
| Production readiness | 25% | Stable releases, real-world usage, incident history, beta labels |
| Next.js compatibility | 20% | App Router, Route Handlers, RSC, static generation, bindings, `next/*` coverage |
| Build reliability | 15% | Linux/Windows/CI behavior, reproducibility, bundle size, cold start |
| Maintainability | 15% | Upgrade path with Next.js releases, documentation, community, Cloudflare commitment |
| Security maturity | 15% | Attack surface, review history, CVE exposure, predictability for auth code |
| Free-tier performance | 10% | CPU/bundle overhead under 10 ms limits |

## 3. vinext vs OpenNext

### 3.1 What each is

- **OpenNext Cloudflare adapter** (`@opennextjs/cloudflare`): builds a standard Next.js app with `next build`, adapts the output to the Workers runtime using `nodejs_compat`, and deploys via Wrangler. It preserves Next.js's own routing, rendering, and build pipeline.
- **vinext** (`vinext`, `@vinext/cloudflare`): a Vite plugin that **reimplements the Next.js API surface** (routing, SSR, RSC, Server Actions, caching, middleware) and deploys to Workers via its own CLI/config. It does not use the standard `next build` output.

### 3.2 Scorecard

| Criterion | Weight | OpenNext | vinext | Notes |
| --- | --- | --- | --- | --- |
| Production readiness | 25% | **5** | **2** | OpenNext is stable 1.x. Cloudflare's own Next.js guide labels vinext beta and advises a compatibility check before production. |
| Next.js compatibility | 20% | **5** | **3** | OpenNext supports App/Pages Router, Route Handlers, RSC, SSR, SSG, ISR, Server Actions, streaming, `next/after`, PPR, `"use cache"`. vinext supports the common path but documents partial image optimization, incomplete PPR/Cache Components, and "mostly supported" `next/*` imports. |
| Build reliability | 15% | **4** | **4** | OpenNext is reliable on Linux/CI but not native Windows. vinext's Vite build is faster and smaller, but it is beta and has its own deploy toolchain. |
| Maintainability | 15% | **4** | **3** | OpenNext tracks Next.js build output and is maintained by the OpenNext community with Cloudflare involvement. vinext is Cloudflare's new default but still beta; its reimplementation means a separate compatibility surface. |
| Security maturity | 15% | **5** | **2** | OpenNext uses Next.js's tested runtime behavior. Public launch material for vinext describes an AI-assisted, one-week rewrite with no traditional human code review and reports that early output reproduced historical Next.js CVEs; this is not a basis for auth-adjacent production code. |
| Free-tier performance | 10% | **3** | **5** | vinext advertises up to ~4× faster builds and up to ~57% smaller client bundles; OpenNext carries the standard Next.js server runtime, which is heavier against a 10 ms CPU cap. |
| **Weighted score** | 100% | **4.50 / 5** | **2.95 / 5** | |

Calculation (OpenNext): `0.25×5 + 0.20×5 + 0.15×4 + 0.15×4 + 0.15×5 + 0.10×3 = 4.50`.
Calculation (vinext): `0.25×2 + 0.20×3 + 0.15×4 + 0.15×3 + 0.15×2 + 0.10×5 = 2.95`.

### 3.3 Decision

**Use OpenNext for the MVP.**

Rationale:

1. Friendvent handles private messages and anonymous capabilities. Predictable security behavior matters more than build speed.
2. OpenNext supports the full set of Next.js features we may need without reimplementing framework semantics.
3. OpenNext is stable and widely deployed; vinext is beta by Cloudflare's own documentation.
4. Cloudflare's recommendation of vinext for new apps is noted, but "newest recommendation" is not a sufficient reason to adopt a beta runtime for a production auth surface.
5. vinext's performance advantage is real and relevant to the free CPU limit, but it is a reason to **re-evaluate**, not a reason to adopt before GA.

The decision is recorded in [ADR 0002](adr/0002-opennext-over-vinext.md).

### 3.4 Re-evaluation triggers

Re-open this decision when any of the following is true:

- vinext exits beta and Cloudflare publishes a stable production-support statement.
- vinext's compatibility dashboard covers every feature Friendvent uses, with no open P1 issues.
- OpenNext stops shipping updates for current Next.js versions.
- Free CPU measurements show OpenNext cannot serve the MVP within 10 ms even after optimization.
- A security review of vinext shows a mature review process and no unresolved auth-adjacent findings.

Migration is feasible: vinext documents a non-destructive `vinext init` and an OpenNext-to-vinext migration path. We keep the app's server logic in framework-agnostic modules (D1 queries, token hashing, date logic) to reduce migration cost.

## 4. Feature compatibility matrix (Friendvent MVP)

| Feature | Used? | OpenNext support | vinext support | Friendvent approach |
| --- | --- | --- | --- | --- |
| App Router | Yes | Supported | Supported | `src/app` |
| Route Handlers | Yes | Supported | Supported | All `/api/*` endpoints |
| Client Components | Yes | Supported | Supported | Dashboards/forms |
| React Server Components | Yes (shells) | Supported | Supported | Thin server shells only |
| Server Actions | No | Supported | Supported | Explicit Route Handlers for CSRF clarity |
| Middleware | No | Supported (Node middleware not yet) | Supported | Avoided; headers via config |
| SSG / static assets | Yes | Supported | Supported | Landing/static pages |
| ISR | No | Supported | Supported | Not used |
| PPR / Cache Components | No | Supported (experimental) | Partial | Not used |
| `next/image` optimization | No | Supported via Cloudflare Images | Partial | No images in MVP |
| Streaming SSR | No | Supported | Supported | Not needed |
| Node.js APIs | Minimal | `nodejs_compat` | Supported | Web Crypto, `Intl` only |
| Edge runtime (`runtime = "edge"`) | No | Not supported | N/A | Never used |
| D1 binding | Yes | Supported | Supported | `getCloudflareContext().env.DB` |
| Turnstile siteverify | Yes | `fetch` in route handler | `fetch` in route handler | Same |
| Web Analytics beacon | Yes (landing only) | Static script | Static script | Manual beacon |
| Custom security headers | Yes | `next.config` + `_headers` | Config-dependent | Both |
| `after()` / background work | No | Supported | Supported | Not used |

## 5. Risk register

Severity = likelihood × impact, scored Low/Medium/High/Critical.

| ID | Risk | Likelihood | Impact | Severity | Mitigation | Trigger / owner |
| --- | --- | --- | --- | --- | --- | --- |
| R-01 | Workers Free 10 ms CPU limit causes 1102 errors on OpenNext cold starts or API routes | Medium | High | **High** | Static shells, client data fetching, tiny APIs, no SSR-heavy paths; measure in preview; optimize before considering paid | Any 1102 in normal use → measure, optimize, then request approval for Workers Paid ($5/mo) |
| R-02 | Native Windows OpenNext builds fail or produce broken output | High (on Windows) | Medium | **High** | Build/deploy only on Workers Builds (Linux) or WSL2; `next dev` remains local; Node 22.12+ enforced | Build failure → use Workers Builds/CI, not native Windows |
| R-03 | OpenNext becomes a maintenance-only path and lags Next.js releases | Medium | High | **High** | Pin Next/OpenNext versions; watch releases; keep server logic framework-agnostic; re-evaluate vinext at GA | OpenNext misses a Next.js security release → migrate or pin |
| R-04 | vinext remains beta or has compatibility gaps if adopted early | High (if adopted) | High | **Critical (avoided)** | Do not adopt for MVP; re-evaluate at GA with compatibility dashboard | Decision gate |
| R-05 | Owner loses the management link; no recovery | Medium | High | **High** | One-time prominent link display, copy/download, warning; optional owner token rotation while cookie valid (post-MVP) | Product/UX review |
| R-06 | Fragment-based links are stripped by some messaging clients/previews | Medium | Medium | **Medium** | Show full link with copy button; test WhatsApp/WeChat/iMessage/SMS; provide "open in browser" instructions | Link usability test |
| R-07 | D1 single-writer throughput or daily limits during a viral calendar | Low | Medium | **Low** | Small queries, indexes, batch, 100k writes/day; free-plan hard stop; no unlimited viral use promised | D1 metrics; request approval before paid |
| R-08 | Turnstile Free is unavailable in mainland China (Enterprise only) | Medium (if audience in China) | High | **High** | Confirm audience/regions; test; consider a free alternative bot check or Turnstile Enterprise only with approval | Product/region decision |
| R-09 | Cloudflare's free network/`workers.dev` is slow or blocked for some users (including mainland China) | Medium | High | **High** | Test from target regions; custom domain on Cloudflare Free may help but mainland performance/ICP rules are separate; do not promise global parity | Launch region decision |
| R-10 | XSS via a dependency or inline script; CSP uses `'unsafe-inline'` for Next hydration | Low | High | **Medium** | React escaping, no `dangerouslySetInnerHTML`, dependency lockfile, audit; nonce CSP post-MVP | Security review |
| R-11 | Token or message body leaks into logs/analytics | Low | High | **Medium** | Fragment tokens, sanitized logger, no app-page analytics, tests that scan logs/network | Every release |
| R-12 | Invite link shared beyond intended friends | Medium | Low/Medium | **Medium** | Invite only grants join; host can rotate; contributor cap; no content access without public link | Host controls |
| R-13 | No per-contributor revocation in MVP | Medium | Medium | **Medium** | Schema supports `status='revoked'`; owner can rotate invite/archive; add revocation endpoint post-MVP | Post-MVP |
| R-14 | Data loss from accidental delete/migration | Low | High | **Medium** | D1 Time Travel 7 days; pre-migration export; no hard-delete UI in MVP | Migration checklist |
| R-15 | Next.js/OpenNext version mismatch breaks build | Medium | Medium | **Medium** | Pin exact versions; `npm ci`; peerDependency check in CI; upgrade deliberately | Dependency update PR |
| R-16 | D1 database size limit (500 MB) | Very low | Medium | **Low** | Text-only, 31 messages/calendar; archive old calendars; metrics | Storage alert |
| R-17 | Cloudflare Web Analytics cannot provide product analytics | High | Low | **Low** | Accept pageview-only landing analytics; no custom events in MVP | Product expectation |
| R-18 | Lost contributor token; contributor cannot edit | Medium | Low | **Low** | Recovery link at join; rejoin via invite; owner can archive | UX |
| R-19 | `Secure` cookie rejected on localhost in some browsers | Low | Low | **Low** | Verify Chrome/Firefox; use preview over HTTPS or local TLS proxy | Local setup |
| R-20 | Free-plan hard stop (1027/1102) looks like an outage to users | Medium | Medium | **Medium** | Status message, retry, monitor; paid plan only with approval | Incident runbook |

## 6. Compatibility verification plan

Run these before declaring the MVP production-ready:

### Build and runtime

- [ ] `npm ci` on Node 22.12+.
- [ ] `npx opennextjs-cloudflare build` succeeds on Linux/Workers Builds.
- [ ] `wrangler deploy --dry-run` reports a bundle well under the 64 MiB limit and a reasonable gzip size.
- [ ] `npm run preview` serves the app in the Workers runtime.
- [ ] `getCloudflareContext().env.DB` works in route handlers in both `next dev` and preview.
- [ ] No `export const runtime = "edge"` anywhere.
- [ ] `nodejs_compat` and compatibility date are set.

### Feature behavior

- [ ] Static landing page and `_next/static` assets are served without invoking the Worker (check logs).
- [ ] `/api/health` works.
- [ ] Create → owner cookie → dashboard works.
- [ ] Invite exchange → join cookie → contributor dashboard works.
- [ ] Message claim is atomic under two parallel requests; exactly one succeeds.
- [ ] Locked message body is absent from the public API response (inspect JSON, not just UI).
- [ ] Edit after unlock returns 403/404 even when crafted manually.
- [ ] Owner sees all messages; contributor sees only own locked messages.
- [ ] Turnstile test keys pass locally; missing secret fails closed.
- [ ] Rate limit returns 429 under a burst.
- [ ] CSP/frame-ancestors/nosniff/referrer headers are present on HTML and API responses.

### Cost and privacy

- [ ] Measure CPU time for create, join, submit, owner read, and public read with `wrangler tail`; count 1102 responses in Workers metrics. Record p50/p95 in the launch notes.
- [ ] Run a 10-minute smoke load at expected peak; count 1102/1027 responses.
- [ ] Search Workers Logs for a known test message body and token; both must be absent.
- [ ] Verify no Web Analytics request on `/manage`, `/join`, `/contribute`, or `/c/*`.
- [ ] Verify no query string or fragment is sent to the server on token claim.
- [ ] Confirm the Cloudflare resource list contains no R2/KV/Queues/DO/Cron resources.

## 7. Exit and fallback strategies

### If free CPU fails

1. Reduce server work: make more pages static, remove dependencies from route handlers, simplify JSON, avoid cold-start-heavy imports.
2. Measure again with `wrangler tail` and Workers metrics.
3. If still failing, request approval for Workers Paid ($5/month minimum).
4. Alternative if paid is not approved: static-export the Next.js UI to Workers Static Assets and implement `/api/*` in a lightweight Worker (Hono or plain `fetch`) without the OpenNext server runtime. This preserves the product and Next.js UI but changes the deployment adapter. It is a significant architecture change and must be documented as a new ADR.

### If OpenNext becomes unsupported

1. Pin the last known-good Next.js/OpenNext pair.
2. Evaluate vinext GA with the compatibility dashboard and a security review.
3. Use `vinext init`/migration guide; keep D1 schema and API business logic unchanged.
4. Re-run the full compatibility and security test plan.

### If Turnstile is unavailable in the target region

1. Confirm the launch region; do not assume.
2. Evaluate a free alternative (for example hCaptcha) with a documented privacy/security review.
3. Do not ship without bot protection on public write endpoints.
4. Any external auth/bot service that could incur recurring cost requires approval.

### If a custom domain is required

1. Use `*.workers.dev` until there is a concrete need.
2. Domain registration and DNS changes are outward-facing/cost decisions; ask first.
3. Add the custom domain to Turnstile hostnames before switching traffic.

## 8. Sign-off

This assessment supports the architecture in [01-architecture.md](01-architecture.md):

- OpenNext is the most reliable Next.js runtime for the Friendvent MVP.
- The free tier is expected to cover data, storage, requests, builds, and bot protection.
- CPU is the only material uncertainty; it is measured and gated, not ignored.
- Vinext is a credible future migration, not an MVP dependency.
