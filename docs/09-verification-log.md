# Friendvent — Local Verification Log

- **Date:** 2026-12-02
- **Scope:** local development, D1 Miniflare, Next.js build, OpenNext Worker bundle
- **Not covered:** remote Cloudflare deployment, real Turnstile keys, production CPU/1102 measurement, CI e2e

This log records what was actually exercised during the architecture reset and initial implementation. It is evidence, not a substitute for the launch checklist in [deployment](05-deployment-and-environments.md).

## 1. Toolchain

| Item | Result |
| --- | --- |
| Local system Node | 20.19.5 (below the required 22.12) |
| Node used for verification | 22.12.0 |
| `npm ci` | Clean install from the lockfile succeeded with Node 22.12 and npm 11.4.2; lockfile resolves from `registry.npmjs.org` so Workers Builds does not depend on a regional mirror |
| `@opennextjs/cloudflare` | 1.20.19 |
| Next.js | 16.4.6 |
| Wrangler | 4.170.0 |
| Vite/Vitest | 8.4.1 / 5.1.2 |

**Action for contributors:** use Node 22.12+ (`nvm use` reads `.nvmrc`) and `npm ci`. An initial install attempt under Node 20 hit npm's `edgesOut` peer-resolution bug; the fix is the documented Node version, not `--legacy-peer-deps` as the default workflow.

## 2. Static checks and unit tests

| Check | Result |
| --- | --- |
| `tsc --noEmit` | Pass |
| `vitest run` | **21 tests passed** (tokens, dates/timezones/DST, validation) |
| `next build` | Pass; 23 routes (8 static including `/icon.svg`, 15 dynamic) |
| `opennextjs-cloudflare build` | Pass on native Windows, with OpenNext's warning that Windows is not fully supported |
| `wrangler deploy --dry-run` | Pass; 5,516.44 KiB uncompressed / 1,146.55 KiB gzip |
| Bindings resolved | `DB`, 4 rate limiters, `ASSETS` |

## 3. D1 schema checks (local Miniflare)

| Test | Result |
| --- | --- |
| `wrangler d1 migrations apply friendvent-db --local` | `0001_initial.sql` applied |
| Duplicate message for one `calendar_day_id` | Rejected: `UNIQUE constraint failed` |
| Contributor display name differing only by case | Rejected: `UNIQUE constraint failed` (NOCASE) |
| Message whose `calendar_id` and day belong to different calendars | Rejected: `FOREIGN KEY constraint failed` |
| Delete calendar | Cascaded days, contributors, messages to zero |
| `PRAGMA foreign_key_check` | No rows |

## 4. Atomic claim and unlock SQL

| Test | Result |
| --- | --- |
| Guarded claim for a future day | Inserted and returned the message id |
| Second claim for the same day | Returned zero rows, no error (`ON CONFLICT DO NOTHING`) |
| Edit before unlock | Updated and returned the message id |
| Edit with `unlock_date > today` false | Returned zero rows |
| Guarded contributor join | Inserted; duplicate name suppressed with zero rows |

## 5. API end-to-end (local `next dev` and built Worker preview)

Turnstile test keys were accepted only because `NEXTJS_ENV=development`.

| Flow | Result |
| --- | --- |
| `GET /api/health` | 200 with no-store and security headers |
| `POST /api/calendars` | 201; owner cookie `__Host-fv_owner` with `Secure; HttpOnly; SameSite=Lax`; public link and `/claim#owner=…` / `/claim#join=…` links returned |
| `GET /claim` | 200; no Cloudflare analytics or Turnstile script in the HTML |
| Owner API with cookie | 200; 3 day rows; `today` computed in the calendar timezone |
| Owner API without cookie | 401 |
| Invite exchange | 200; 1-hour `__Host-fv_invite` cookie |
| Duplicate contributor name after join | 409 |
| Join | 201; contributor cookie set; invite cookie cleared; recovery link returned |
| Contributor claim | 201 |
| Duplicate contributor claim | 409 |
| Public API before unlock | `message: null`; body absent from JSON |
| Edit before unlock | 200 |
| Simulated unlock (D1 date moved into the past) | Edit → 404; public API returned the edited body |
| Rate limit burst (PATCH) | 429 after the configured allowance |
| Mutation without `Origin` | 403 |
| JSON body above 16 KB | 413 `payload_too_large` before parsing |
| Invite rotation | 201; old invite 401; new invite 200 |
| Archive | Public 404; contributor 403; owner still 200 |
| Restore | Public 200 |
| Owner message | 201; duplicate owner claim 409; owner sees `isOwner: true`, public remains sealed |

## 6. Worker runtime preview

`wrangler dev` with the OpenNext bundle served:

- `/api/health` 200
- `/` 200
- `/create` 200
- `POST /api/calendars` 201
- `POST /api/owner/messages` 201

No `StaticAssetsIncrementalCache` errors after switching to the default OpenNext config. No message body or token appeared in the Worker log; only route/status and error code fields.

Header checks on the Worker runtime:

- `/claim` returned the strict same-origin-only CSP (`script-src 'self' 'unsafe-inline'`, `connect-src 'self'`, no Turnstile/analytics origins).
- `/` returned the global CSP that allows Turnstile and the landing analytics beacon.
- `public/_headers` parsed all three rules (`/_next/static/*`, `/*`, `/claim`).

## 7. Windows note

The OpenNext build and preview **happened to work** on this Windows machine with Node 22.12. The adapter still prints its official warning that Windows is not fully supported. Workers Builds (Linux) remains the production build path; do not treat this local success as a support guarantee.

## 8. First production deployment (2026-12-03)

| Item | Result |
| --- | --- |
| Production D1 | Created `friendvent-db` (`ff169f7c-0fd4-4445-bc64-ec699e50cb53`), region WEUR |
| Production migration | `0001_initial.sql` applied; tables verified |
| Worker | Deployed as `friendvent`, custom domain `https://friendvent.tinycompressor.com`; current version `16ab9a91-1c9b-43fa-8d5f-19bb12f32237` |
| Public health | `GET /api/health` → 200 `{"ok":true,"service":"friendvent"}` |
| Homepage | `GET /` → 200; one-field quick-create flow (name → 24-day calendar starting today) |
| Create page | `GET /create` → 200 (advanced setup) |
| Worker startup | ~100–153 ms on the first deployments; bundle 5,524.75 KiB / 1,150.79 KiB gzip |
| Protected write before secret | `POST /api/calendars` → 503 `temporarily_unavailable` (expected until `TURNSTILE_SECRET_KEY` is set) |
| `workers.dev` | Disabled (`workers_dev=false`); also unreachable from the current China network |
| Turnstile Site Key | Production key `0x4AAAAAAGc2MVJ_e-w1p8ie` used for the production build |
| Turnstile Secret | **Not yet set** (`wrangler secret list` returned `[]`) |

Deployment note: `wrangler deploy` delegates to `opennextjs-cloudflare deploy` when it detects an OpenNext project; that wrapper spawned Wrangler under the system Node 20 and failed. The successful deploy used `OPEN_NEXT_DEPLOY=true` with Node 22.12 to deploy the already-built `.open-next` bundle directly. Workers Builds on Linux remains the preferred repeatable path.

Network note: from the current China network, `friendvent.arvinchan2023.workers.dev` resolves (via public DoH) to Cloudflare anycast addresses but TCP connections are reset/time out. The custom domain `friendvent.tinycompressor.com` is reachable and returned 200. This confirms risk R-09; use the custom domain for sharing.

## 9. Not yet verified (launch gates)

- [x] Remote D1 creation and migration.
- [ ] Set the production Turnstile Secret and verify a real create/join/submit flow.
- [ ] Add `friendvent.tinycompressor.com` to the Turnstile widget hostnames.
- [ ] Workers Builds deploy on Linux with Node 22.12 (CLI deploy used instead).
- [ ] CPU p50/p95 and `1102` rate on Workers Free; see risk R-01.
- [ ] Automated CI e2e and concurrency test.
- [ ] Safari/iOS cookie behavior for `__Host-` + `Secure` on localhost.
- [ ] Log/analytics privacy scan on a real deployment.
- [ ] `npm audit` against the public npm registry (the configured mirror returns `NOT_IMPLEMENTED` for the advisory endpoint).
- [ ] Rollback and Time Travel drill.
