# ADR 0002 — OpenNext Cloudflare Adapter for the MVP

- **Status:** Accepted
- **Date:** 2026-12-02
- **Related:** [Risk assessment](../07-risks-and-compatibility.md)

## Context

Cloudflare documents two ways to run Next.js on Workers:

1. **vinext** — Cloudflare's new Vite-based reimplementation of the Next.js API surface. It is the current default recommendation in Cloudflare's Next.js guide, but the guide explicitly labels it **beta** and advises a compatibility check before production.
2. **OpenNext Cloudflare adapter** — adapts a standard `next build` output to Workers. It is stable at 1.20.x, supports Next.js 16.4.5+, and is now framed by Cloudflare as the maintenance path for existing apps.

The user explicitly asked not to select vinext solely because it is the newest recommendation, and to choose the most reliable solution for the Friendvent MVP.

## Decision

Use **`@opennextjs/cloudflare`** with Next.js 16.4.x for the MVP.

## Rationale

- **Production readiness:** OpenNext is stable and widely deployed; vinext is beta.
- **Feature compatibility:** OpenNext supports App Router, Route Handlers, RSC, SSR, SSG, ISR, Server Actions, streaming, and middleware. vinext supports the common path but documents gaps (partial image optimization, incomplete PPR/Cache Components, "mostly supported" `next/*` imports).
- **Security:** Friendvent's auth surface is small but sensitive. A mature adapter that preserves Next.js's tested behavior is preferable to a one-week AI-assisted reimplementation still in beta.
- **Operational model:** OpenNext uses standard Wrangler/Workers Builds, matching the rest of this architecture. vinext introduces its own `cloudflare.config.ts`/`cf` CLI workflow.
- **Free-tier performance:** vinext advertises faster builds and smaller bundles, which matters for the 10 ms CPU limit. This is the strongest argument for vinext and the reason the decision is scheduled for re-evaluation, but it does not outweigh beta status for the MVP.

Weighted score: OpenNext 4.50/5 vs vinext 2.95/5. See [risk assessment §3](../07-risks-and-compatibility.md#32-scorecard).

## Consequences

Positive:

- Broad Next.js compatibility and a familiar build/deploy path.
- Stable security and upgrade behavior.
- Server logic can stay framework-agnostic for a future migration.

Negative / accepted:

- OpenNext is heavier than vinext; the Workers Free CPU limit remains a risk.
- OpenNext is now the "maintenance path" in Cloudflare's docs; long-term support must be monitored.
- Native Windows builds are unreliable; Workers Builds/Linux is required.

## Re-evaluation triggers

- vinext exits beta with a stable support statement.
- vinext compatibility covers Friendvent's features with no P1 gaps.
- OpenNext stops supporting current Next.js releases.
- Free CPU measurements show OpenNext cannot meet the MVP budget after optimization.

## Migration path

Keep D1 queries, token utilities, date logic, and API contracts in framework-agnostic TypeScript modules. If vinext becomes the better choice, migrate the rendering/routing layer and re-run the full security and compatibility test plan.
