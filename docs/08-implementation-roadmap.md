# Friendvent — Revised Implementation Roadmap

- **Status:** Active
- **Date:** 2026-12-02
- **Architecture:** [Cloudflare-first](01-architecture.md) · [OpenNext runtime](adr/0002-opennext-over-vinext.md)
- **Rule:** Product functionality is not reduced to simplify deployment.

## 1. Current status

| Phase | Status | Notes |
| --- | --- | --- |
| 0. Architecture reset | **Complete** | Eight deliverables + three ADRs written on 2026-12-02 |
| 1. Project foundation | **Complete** | Scaffold, config, schema, shared security/date/token modules; typecheck and unit tests pass |
| 2. Host flow | **Implemented** | Create, owner session, dashboard, invite rotation, archive/restore, owner message; API verified locally |
| 3. Contributor flow | **Implemented** | Invite exchange, join, contributor session, recovery link; API verified locally |
| 4. Message and reveal flow | **Implemented** | Atomic claim, edit-before-unlock, server-filtered public reveal; verified locally |
| 5. Abuse and privacy hardening | **Implemented** | Turnstile, rate limits, security headers, sanitized logging, landing-only analytics; local checks pass |
| 6. Verification | **In progress** | Unit/build/D1/API smoke complete; CI e2e, browser UX, and free-plan CPU measurement pending |
| 7. Production launch | **In progress** | D1 created and migrated; Worker deployed at `friendvent.tinycompressor.com`; Turnstile secret, hostname update, and production e2e verification pending |

Evidence for implemented phases is recorded in the [local verification log](09-verification-log.md). The acceptance checkboxes below remain the definition of done; unchecked items are launch gates, not assumptions.

## 2. Critical path

```mermaid
flowchart LR
    P0[0 Architecture] --> P1[1 Foundation]
    P1 --> P2[2 Host flow]
    P1 --> P3[3 Contributor flow]
    P2 --> P4[4 Messages + reveal]
    P3 --> P4
    P4 --> P5[5 Hardening]
    P5 --> P6[6 Verification]
    P6 --> P7[7 Launch]
```

Phases 2 and 3 can proceed in parallel once the schema, token utilities, and session helpers exist. Phase 4 depends on both.

## 3. Phase details

### Phase 0 — Architecture reset (complete)

Deliverables:

- Updated architecture, dependency map, schema, auth/security design, deployment plan, cost analysis, risk assessment, roadmap.
- ADRs for Cloudflare-first, OpenNext, and anonymous capability auth.
- Decision: no Supabase; no R2/KV/Queues/DO/Cron in the MVP.

Acceptance:

- [x] Eight required deliverables exist and cross-link.
- [x] vinext vs OpenNext comparison is documented with a defensible decision.
- [x] Free-tier limits and the 10 ms CPU risk are explicit.
- [x] No paid resource is proposed without an approval gate.

### Phase 1 — Project foundation

Tasks:

- Next.js 16.4 App Router scaffold with TypeScript strict mode.
- `package.json` scripts, `.nvmrc` (22.12+), lockfile.
- `wrangler.jsonc` with D1 binding, rate-limit bindings, assets, `nodejs_compat`.
- `open-next.config.ts` with the default OpenNext config (no incremental cache, no R2/KV).
- `next.config.ts` with `initOpenNextCloudflareForDev()` and security headers.
- `migrations/0001_initial.sql` from [database doc](03-database-schema-and-migrations.md).
- Shared modules:
  - `tokens.ts` — CSPRNG, base64url, SHA-256 hex, constant-time compare.
  - `dates.ts` — IANA timezone validation, today-in-timezone, civil date arithmetic.
  - `validation.ts` — Zod schemas for all inputs.
  - `http.ts` — JSON responses, no-store, error mapping, Origin/CSRF checks.
  - `auth.ts` — cookie names/flags, owner/contributor lookup, hashing.
  - `logger.ts` — allowlisted diagnostic fields.
- `/api/health` route handler.
- `.dev.vars.example`, `.env.example`, `.gitignore`.
- `public/_headers` security headers for static assets.

Acceptance:

- [ ] `npm run typecheck` passes.
- [ ] Unit tests for token hashing, base64url, date math, timezone conversion, and Zod validation pass.
- [ ] `npm run db:migrate:local` applies `0001_initial.sql` cleanly.
- [ ] `PRAGMA foreign_key_check` is clean.
- [ ] `next dev` starts on Windows; bindings resolve locally.
- [ ] No secret is committed; `.dev.vars` and `.env.local` are ignored.

### Phase 2 — Host flow

Tasks:

- Landing page with create CTA and capability-link claim handling.
- `/create` form: title, description, host name, timezone, start date, day count, Turnstile.
- `POST /api/calendars`:
  - Origin/CSRF, rate limit, Turnstile, Zod validation.
  - Generate ids/tokens/hashes.
  - Atomic `batch()` insert of calendar + days.
  - Set owner cookie; return public link and one-time owner recovery link.
- `POST /api/auth/owner` token exchange (fragment → cookie).
- `/manage` owner dashboard:
  - Calendar summary, day list, all messages, contributor list.
  - Invite link display/rotate.
  - Title/description edit; archive.
- `GET/PATCH /api/owner/calendar`, `POST /api/owner/invite`, `POST /api/owner/messages`.

Acceptance:

- [ ] Creating a calendar inserts exactly one calendar and `day_count` day rows.
- [ ] Owner cookie is `HttpOnly; Secure; SameSite=Lax; Path=/; __Host-`.
- [ ] Owner recovery link is shown once with a clear "save this" warning.
- [ ] A second browser without the cookie cannot access owner endpoints.
- [ ] Invite rotation invalidates the old invite and returns a new one.
- [ ] Owner can claim an open future day; past days are rejected.
- [ ] No raw token appears in D1, logs, or the URL after claim.
- [ ] Archived calendars are not readable publicly but remain owner-readable.

### Phase 3 — Contributor flow

Tasks:

- Invite claim `POST /api/auth/invite` (fragment → 1-hour invite cookie).
- `/join` form: display name + Turnstile.
- `POST /api/join`:
  - Verify invite cookie + Turnstile + rate limit.
  - Guarded insert with contributor cap (50) and case-insensitive name uniqueness.
  - Set contributor cookie; return one-time contributor recovery link.
- `POST /api/auth/contributor` recovery exchange.
- `/contribute` dashboard:
  - Calendar summary, own messages, open future days.
  - Claim/submit and edit forms.
- `GET /api/contributor/me`.

Acceptance:

- [ ] A valid invite joins; an invalid/rotated invite is rejected.
- [ ] Duplicate display names (case-insensitive) return 409.
- [ ] The 51st contributor is rejected atomically.
- [ ] Contributor cookie is set; the invite cookie is cleared.
- [ ] A contributor sees only their own locked messages; no other locked bodies.
- [ ] A contributor cannot read another calendar's data by changing ids.

### Phase 4 — Message and reveal flow

Tasks:

- `POST /api/contributor/messages` with the guarded claim SQL.
- `PATCH /api/contributor/messages/:id` with the guarded edit SQL.
- Public `GET /api/calendars/:publicId` with two-query reveal (days + unlocked messages).
- `/c/[publicId]` public daily view:
  - Locked/sealed state, unlocked message cards, empty-unlocked state.
  - Calendar timezone and today label.
- Empty states, loading states, and retry behavior.

Acceptance:

- [ ] Two parallel claims for the same day yield exactly one 201 and one 409.
- [ ] A locked day's body is absent from the public JSON, DevTools, and page source.
- [ ] A day unlocks at 00:00 in the calendar's IANA timezone (test with two timezones).
- [ ] Editing after unlock is rejected even with a crafted request.
- [ ] A contributor cannot edit another contributor's message.
- [ ] An unlocked day with no message shows an explicit empty state.
- [ ] Public responses are `Cache-Control: no-store`.

### Phase 5 — Abuse and privacy hardening

Tasks:

- Turnstile widget component with action values and test-key support.
- Server siteverify helper: success, action, hostname, fail-closed.
- Rate limit bindings applied to create/join/auth/write/public routes.
- Security headers on Next and static responses; CSP allowlist for Turnstile/analytics.
- Central logger: no bodies, tokens, names, IPs, or full URLs.
- Web Analytics beacon only on the landing page; no app-page beacon.
- `public/_headers` for immutable assets and baseline headers.
- Input limits and consistent 400/403/409/429 error bodies.

Acceptance:

- [ ] Missing/expired/reused Turnstile token fails closed.
- [ ] A burst over the configured limit returns 429 with `Retry-After`.
- [ ] CSP includes Turnstile/analytics origins and blocks everything else.
- [ ] `frame-ancestors 'none'`, `X-Frame-Options: DENY`, `nosniff`, `no-referrer` present.
- [ ] No message body or token appears in Workers Logs during an e2e run.
- [ ] No analytics request on app routes.
- [ ] No third-party scripts other than Turnstile (forms) and the landing beacon.

### Phase 6 — Verification and free-tier measurement

Tasks:

- Unit tests: tokens, hashes, dates, timezones, validation, error mapping.
- D1 integration tests: constraints, cascade, composite FK, claim concurrency, reveal boundary.
- End-to-end tests: create → invite → join → claim → reveal → edit lockout → rotate.
- Manual security tests: cookie flags, CSRF, IDOR, token replay, XSS payloads.
- Build verification on Workers Builds/Linux (Node 22.12+).
- CPU and latency measurement: `wrangler tail` for p50/p95 plus Workers metrics for 1102s.
- Cost/resource audit: no R2/KV/Queues/DO/Cron.

Acceptance:

- [ ] All tests pass in CI.
- [ ] OpenNext build succeeds on Linux.
- [ ] No 1102 under a 10-minute expected-peak smoke test; if any, mitigation plan documented.
- [ ] Logs/analytics privacy scan passes.
- [ ] Risk register reviewed with no unmitigated Critical/High items outside accepted residual risks.

### Phase 7 — Production launch

Tasks:

- Create production D1; replace `database_id`.
- Apply `0001_initial.sql` to production; verify `d1_migrations`.
- Create production Turnstile widget; set secret and build site key.
- Connect Workers Builds; set Node 22.12 and build-time env vars.
- Deploy to `*.workers.dev`; run the first-deploy checklist.
- Small beta with friends; monitor errors, CPU, quota, and user feedback.
- Optional: custom domain (approval required), Web Analytics token, staging environment.

Acceptance:

- [ ] First-deploy checklist in [deployment doc](05-deployment-and-environments.md#7-first-deploy-checklist) is complete.
- [ ] A real create/join/submit/reveal cycle succeeds on production.
- [ ] Owner and contributor recovery links work.
- [ ] No paid resource exists; billing shows $0.
- [ ] Monitoring and rollback commands are documented and tested.

## 4. Decision gates (require user approval)

| Gate | Why |
| --- | --- |
| Enable Workers Paid ($5/month minimum) | Recurring cost |
| Add R2, KV, Queues, Durable Objects, or Cron as a dependency | New resource, possible cost/complexity |
| Purchase or transfer a custom domain | Outward-facing, recurring registrar cost |
| Enable any external auth, email, analytics, or error-tracking service | Privacy and possible cost |
| Run a destructive D1 restore or hard-delete production data | Irreversible data operation |
| Change the product model (accounts, public directory, media, payments) | Major product change |
| Send message content/metadata to a new third party | Significant privacy implication |

Routine technical choices (file layout, validation library, CSS approach, error codes, test tooling) do not require approval.

## 5. Definition of done (MVP)

- A host can create a calendar without an account and receive a management link.
- Friends can join via invite, claim days, and submit messages.
- Messages unlock on the correct local date, enforced server-side.
- Locked content never reaches an unauthorized browser.
- Owner can see all content, rotate invites, edit metadata, and archive.
- Turnstile and rate limits protect all write paths.
- Cookies, CSP, CSRF, and SQL constraints pass the security checklist.
- No message content or raw token appears in logs or analytics.
- The app runs on Workers Free within limits, or the CPU risk has a documented, approved mitigation.
- Deployment, rollback, and migration runbooks are tested.
- Recurring cost is $0 unless the user explicitly approves otherwise.

## 6. Post-MVP backlog (not scheduled)

| Item | Gate |
| --- | --- |
| Contributor revocation endpoint | Routine; schema already supports `status` |
| Owner token rotation / re-display recovery link | Routine; security UX |
| Email invitations/reminders | External service, privacy + cost approval |
| Image messages | R2 + upload validation, approval |
| Reactions/comments | Product change |
| Custom domain | Purchase/DNS approval |
| Staging environment | Routine; uses free D1 database |
| Nonce-based CSP | Routine hardening if CPU allows |
| Strict global rate limits (Durable Object) | Only if abuse requires it |
| vinext migration | Only after GA + compatibility/security review |
| Accessibility audit and localization | Routine product quality |

## 7. Immediate next actions

1. Do a browser UX pass on `/create`, `/manage`, `/join`, `/contribute`, and `/c/[publicId]` (network, accessibility, mobile).
2. Add automated integration tests for D1 constraints/concurrency and a Playwright e2e for create → invite → join → claim → reveal.
3. Create the real D1 database and Turnstile widget, apply the migration, and deploy through Workers Builds.
4. Measure CPU p50/p95 and 1102 rate on the Free plan during a small beta.
5. Review the residual risks in [07-risks-and-compatibility.md](07-risks-and-compatibility.md) before inviting users.

No paid resource will be created during these steps.
