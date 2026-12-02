# ADR 0001 — Cloudflare-First Architecture

- **Status:** Accepted
- **Date:** 2026-12-02
- **Supersedes:** Next.js + Supabase proposal

## Context

Friendvent is a small, privacy-sensitive social product with anonymous ownership, shared calendars, private messages, and daily reveals. The previous proposal used Next.js with Supabase for database and auth. The user has directed the project to use Cloudflare as the primary infrastructure provider and to avoid Supabase unless a specific technical limitation requires it.

Cloudflare provides the required primitives on its free plan: Workers, D1, Turnstile, rate limiting, static assets, DNS/CDN, and Web Analytics. Friendvent does not need file storage, background queues, scheduled jobs, or traditional user accounts in the MVP.

## Decision

Use Cloudflare as the primary infrastructure provider:

- Next.js + React + TypeScript frontend.
- Cloudflare Workers runtime via OpenNext.
- Cloudflare D1 for application data.
- Turnstile for bot protection.
- Workers Rate Limiting for abuse control.
- Workers Static Assets for build assets.
- Cloudflare Web Analytics on the landing page only.
- Cloudflare DNS/CDN.

Do **not** introduce Supabase, Auth0, Clerk, Google Analytics, Vercel, or an external database in the MVP. Do not provision R2, KV, Queues, Durable Objects, or Cron Triggers without a documented requirement.

## Consequences

Positive:

- One vendor, one deployment target, one data plane.
- Free-tier-compatible for expected volume.
- D1's constraints and batch API provide the atomicity Friendvent needs.
- Turnstile and rate limiting cover abuse without a CAPTCHA vendor.
- No account system or email data to protect.

Negative / accepted:

- D1 is SQLite with a single writer per database; this is adequate at Friendvent's scale but not a general-purpose scaling strategy.
- The Workers Free CPU limit is a real constraint for a Next.js runtime; it is measured and gated.
- Anonymous capabilities require careful link UX; lost links are not recoverable by design.
- Cloudflare regional availability (notably mainland China) must be validated against the target audience; Turnstile Free is not available in China.

## Alternatives rejected

| Alternative | Reason |
| --- | --- |
| Supabase + Vercel | Two vendors, project pausing/limits, unnecessary auth/storage features; conflicts with the Cloudflare-first direction |
| Workers + external Postgres | Adds a paid/managed database and network dependency; D1 is sufficient |
| Firebase | Vendor lock-in and a different auth/data model; no need |
| Static-only app | Cannot enforce server-side daily unlock or anonymous capability authorization safely |

## Review trigger

Revisit if D1 limits, regional availability, Turnstile availability, or Workers CPU make the free-tier architecture unable to meet the product requirements. Any move to a paid resource is a separate approval gate.
