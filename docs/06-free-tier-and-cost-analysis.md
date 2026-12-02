# Friendvent — Free-Tier Usage and Cost Analysis

- **Status:** Accepted
- **Date:** 2026-12-02
- **Target:** **$0/month recurring cost**
- **Constraint:** No paid resource or recurring financial commitment without explicit user approval

## 1. Free-tier inventory

All limits below are from Cloudflare's public documentation as of 2026-12-02. Limits can change; verify before launch.

| Product | Free-plan allowance | Friendvent use | Headroom |
| --- | --- | --- | --- |
| Workers requests | 100,000/day (resets 00:00 UTC) | API + dynamic HTML only; static assets bypass the Worker | High |
| Workers CPU | 10 ms/request | API route handlers; see §4 | **Uncertain** |
| Workers subrequests | 50/request | 1 D1 batch + 1 Turnstile call | High |
| Workers memory | 128 MB | Tiny JSON responses | High |
| Workers Static Assets | Free, unlimited requests | JS/CSS/HTML assets, `_next/static` | Effectively unlimited |
| D1 rows read | 5,000,000/day | Public/owner/contributor queries | Very high |
| D1 rows written | 100,000/day | Calendar + days + joins + messages | Very high |
| D1 storage | 5 GB/account; 500 MB/database | Text messages + indexes, well under 100 MB | Very high |
| D1 databases | 10/account | 1 production (+ optional staging) | High |
| D1 queries/invocation | 50 | 1–2 per endpoint | High |
| D1 Time Travel | 7 days | Backup/recovery | Adequate |
| Turnstile | Unlimited challenges/verifications; 20 widgets; 10 hostnames/widget; 7-day analytics | 1 widget | Effectively unlimited |
| Workers Rate Limiting | Included on Free; no separate charge | 4 bindings | High |
| Workers Builds | 3,000 build minutes/month; 1 concurrent; 20-min timeout | ~30–60 builds/month | Very high |
| Workers Logs | 0.5 GB/day ingestion; 7-day retention | Sanitized operational logs | High |
| Web Analytics | Free, cookieless | Landing page only | Effectively unlimited |
| DNS/CDN | Free plan | One Worker hostname | High |
| `*.workers.dev` hostname | Free | Initial production URL | High |

Sources: [Workers limits](https://developers.cloudflare.com/workers/platform/limits/), [D1 limits](https://developers.cloudflare.com/d1/platform/limits/), [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/), [Workers Builds limits](https://developers.cloudflare.com/workers/ci-cd/builds/limits-and-pricing/), [Turnstile plans](https://developers.cloudflare.com/turnstile/plans/), [Workers Rate Limiting](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/), [Web Analytics](https://developers.cloudflare.com/web-analytics/).

## 2. Load model

Planning scenario, deliberately generous for a friends-and-family product:

| Assumption | Value |
| --- | --- |
| New calendars per month | 100 |
| Contributors per calendar | 20 |
| Messages per calendar | 30 |
| Public visits per calendar | 500 |
| API requests per public visit | 1–2 |
| Owner/contributor sessions per calendar | 50 |
| Builds per month | 30 |
| Average build time | 4 minutes |

Derived monthly volume:

| Metric | Estimate | Free allowance (per day × 30) | Utilization |
| --- | --- | --- | --- |
| Worker requests | ~250,000 | 3,000,000 | ~8% |
| D1 rows read | ~2,500,000 | 150,000,000 | ~2% |
| D1 rows written | ~8,000 | 3,000,000 | <0.3% |
| D1 storage | < 10 MB | 5 GB | <0.2% |
| Build minutes | ~120 | 3,000 | ~4% |
| Turnstile verifications | ~5,000 | Unlimited | — |

Even a 10× traffic spike stays within most free limits. The daily Workers request cap (100,000/day) is the first volume limit that could bind during a viral moment; the CPU limit is more likely to bind first.

## 3. What is deliberately not provisioned

| Resource | Why not | Cost if introduced |
| --- | --- | --- |
| R2 | No uploads/exports/ISR cache; messages are text | Free tier exists, but adds a resource and operational surface; approval required |
| KV | No session/cache/temp state; rate limiting binding covers counters | Free tier exists, but unnecessary |
| Queues | No background jobs | Paid product; **not approved** |
| Durable Objects | D1 single-writer + `batch()` is sufficient; no strict global rate limit needed | Free SQLite DO exists, but unnecessary and adds complexity |
| Cron Triggers | Unlock is computed per request | Free, but unnecessary |
| Workers Paid | Free limits are expected to suffice; CPU risk is monitored | **$5/month minimum**, requires approval |
| External auth | Anonymous capability tokens | Avoided |
| External analytics | Cloudflare Web Analytics | Avoided |
| Domain registration | `workers.dev` is free | Recurring registrar fee; requires approval |
| Email provider | No email collection | Avoided |

## 4. The one real cost risk: Workers Free CPU

Cloudflare Workers Free allows **10 ms CPU per request**, excluding time spent waiting on I/O such as D1. Cloudflare's own limits documentation notes that SSR and authentication-heavy workloads commonly consume 10–20 ms. A Next.js/OpenNext Worker can therefore exceed the free CPU budget on cold starts or heavier routes, returning error 1102.

Friendvent's design minimizes this risk:

- Dynamic data is fetched by client components from small JSON APIs; pages are thin shells.
- API handlers do 1–2 D1 queries and no React SSR.
- No ISR, image optimization, PPR, middleware, or large server-side rendering.
- Static assets bypass the Worker entirely.
- No third-party SDKs in the request path (only one Turnstile siteverify fetch on protected writes).

This is likely to fit within 10 ms for warm API requests, but it is **not guaranteed**. The risk is tracked as [R-01](07-risks-and-compatibility.md#5-risk-register).

### Decision rule

1. Launch on Workers Free.
2. Measure `1102` responses in Workers metrics and CPU time with `wrangler tail` during a preview and a small production beta.
3. If 1102s occur during normal use, first reduce server work (cache static shells, simplify API serialization, avoid cold-start-heavy dependencies).
4. If the free CPU limit still blocks normal use, **ask the user for approval** before upgrading to Workers Paid ($5/month minimum). Do not enable it silently.

Workers Paid also changes D1 limits and removes the 10 ms CPU cap (default 30 seconds, configurable). It remains a recurring commitment and a gated decision.

## 5. Monthly cost scenarios

| Scenario | Workers | D1 | Turnstile | Builds | Analytics | Total |
| --- | --- | --- | --- | --- | --- | --- |
| Local development | $0 | $0 (local) | $0 (test keys) | $0 | $0 | **$0** |
| MVP production, low traffic | $0 | $0 | $0 | $0 | $0 | **$0** |
| 10× planning load | $0 | $0 | $0 | $0 | $0 | **$0** |
| CPU insufficient (contingency) | $5/mo minimum | included limits | $0 | $0 | $0 | **$5/mo**, requires approval |
| Images added (future) | $0 | $0 | $0 | $0 | $0 | R2 free tier likely; approval required |

No scenario in the MVP creates an automatic overage: Free-plan Workers, D1, and Workers Logs stop at their limits rather than billing. That is intentional.

## 6. Guardrails against accidental spend

- Do not add a payment method or upgrade the account without approval.
- Do not create Queues, paid Durable Objects, or R2 buckets as part of routine work.
- Set a Cloudflare billing notification at the lowest threshold ($0.01) if a payment method exists.
- Review the Cloudflare dashboard resource list monthly: it should contain only the Worker, one D1 database, one Turnstile widget, and optionally one Web Analytics site.
- CI must not run `wrangler d1 create`, `wrangler r2 bucket create`, or any resource-creation command automatically.
- D1 migrations are manual and reviewed; they do not create resources.
- Custom-domain purchase and DNS changes are explicit decision gates.

## 7. Alternatives considered (cost context)

| Alternative | Recurring cost | Why not chosen |
| --- | --- | --- |
| Vercel + Supabase | Free tiers exist but with project pausing, compute/egress limits, and two vendors | User direction is Cloudflare-first; fewer moving parts |
| Supabase only | Free tier can pause; auth/storage features exceed MVP needs | No technical limitation justifies it; would add a second platform |
| Clerk/Auth0 | Free tiers, then per-MAU pricing | Traditional accounts are not a product requirement |
| Google Analytics | Free | Privacy-hostile for private messages; unnecessary |
| Workers Paid at launch | $5/month | Not justified until CPU measurement shows a need; requires approval |

## 8. Conclusion

- **Expected recurring cost: $0/month.**
- All product data fits comfortably in D1's free tier.
- Turnstile, rate limiting, analytics, builds, and logs are free at the planned volume.
- The only material uncertainty is the 10 ms Workers Free CPU limit. It is an engineering risk, not a known billing event.
- The architecture is explicitly designed to stay within free CPU by avoiding SSR-heavy paths and unnecessary Cloudflare primitives.
- Any upgrade or paid resource requires an explicit user decision, supported by measured evidence.
