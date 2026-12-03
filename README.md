# Friendvent

Friendvent is a private, collaborative advent-style calendar for friends and family. A host creates a calendar, shares one invite link, and contributors claim days and write messages. Each message is revealed only on its unlock date, validated on the server.

**Status:** architecture reset complete and core MVP implemented locally (2026-12-02). First production deployment is live at **https://friendvent.tinycompressor.com** (2026-12-03); Turnstile secret and end-to-end production verification are pending.

## Stack

| Layer | Choice |
| --- | --- |
| UI | Next.js 16 (App Router) + React 19 + TypeScript |
| Runtime | Cloudflare Workers |
| Next.js adapter | OpenNext Cloudflare adapter (`@opennextjs/cloudflare`) |
| Database | Cloudflare D1 |
| Bot protection | Cloudflare Turnstile |
| Rate limiting | Workers Rate Limiting bindings |
| Analytics | Cloudflare Web Analytics (landing page only, no app paths) |
| DNS/CDN | Cloudflare |
| Not used in MVP | Supabase, R2, KV, Queues, Durable Objects, Cron Triggers, external auth, external analytics |

## Documentation

| # | Deliverable | Document |
| --- | --- | --- |
| 1 | Technical architecture | [docs/01-architecture.md](docs/01-architecture.md) |
| 2 | Infrastructure dependency map | [docs/02-infrastructure-dependency-map.md](docs/02-infrastructure-dependency-map.md) |
| 3 | Database schema and migrations | [docs/03-database-schema-and-migrations.md](docs/03-database-schema-and-migrations.md) |
| 4 | Authentication and security | [docs/04-authentication-and-security.md](docs/04-authentication-and-security.md) |
| 5 | Deployment and environments | [docs/05-deployment-and-environments.md](docs/05-deployment-and-environments.md) |
| 6 | Free-tier and cost analysis | [docs/06-free-tier-and-cost-analysis.md](docs/06-free-tier-and-cost-analysis.md) |
| 7 | Risks and compatibility | [docs/07-risks-and-compatibility.md](docs/07-risks-and-compatibility.md) |
| 8 | Implementation roadmap | [docs/08-implementation-roadmap.md](docs/08-implementation-roadmap.md) |
| — | Local verification log | [docs/09-verification-log.md](docs/09-verification-log.md) |
| — | 当前用户使用流程（中文） | [docs/10-user-flows.zh-CN.md](docs/10-user-flows.zh-CN.md) |
| — | 视觉设计实现记录 | [docs/11-visual-design.md](docs/11-visual-design.md) |

Decisions are recorded as ADRs:

- [ADR 0001: Cloudflare-first architecture](docs/adr/0001-cloudflare-first-architecture.md)
- [ADR 0002: OpenNext Cloudflare adapter for the MVP](docs/adr/0002-opennext-over-vinext.md)
- [ADR 0003: Anonymous capability authentication](docs/adr/0003-anonymous-capability-auth.md)

## Local development

Prerequisites: Node.js **22.12+** (required by the current OpenNext adapter), npm, and a Cloudflare account for remote resources. `next dev` works on native Windows; full OpenNext builds are supported on Linux/WSL2 or Workers Builds.

```bash
npm ci
cp .dev.vars.example .dev.vars          # Turnstile test secret
cp .env.example .env.local              # Turnstile test site key
npx wrangler d1 migrations apply friendvent-db --local
npm run dev
```

Create the production D1 database and replace the placeholder id in `wrangler.jsonc` before the first deploy. See [docs/05-deployment-and-environments.md](docs/05-deployment-and-environments.md).

## Cost

Expected recurring cost: **$0/month** on the Workers Free plan. The one material uncertainty is the 10 ms CPU limit per request; see [docs/06-free-tier-and-cost-analysis.md](docs/06-free-tier-and-cost-analysis.md). No paid resource is created without explicit approval.

## Security summary

- 256-bit random capability tokens; only SHA-256 hashes are stored.
- `HttpOnly`, `Secure`, `SameSite=Lax`, `__Host-` cookies.
- All authorization and daily-unlock checks are server-side.
- Message claims are atomic in D1; one message per calendar day.
- Turnstile + rate limiting on creation, join, and submission.
- No message bodies, tokens, or private identifiers in logs or analytics.
