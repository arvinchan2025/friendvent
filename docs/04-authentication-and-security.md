# Friendvent — Authentication and Security Design

- **Status:** Accepted
- **Date:** 2026-12-02
- **Related:** [ADR 0003](adr/0003-anonymous-capability-auth.md) · [Database](03-database-schema-and-migrations.md)

## 1. Security goals

1. Only the host can manage a calendar.
2. Only invited contributors can claim days and write messages.
3. A message body is never readable before its unlock date, regardless of client behavior.
4. A stolen invite does not expose a calendar's content; it only allows joining.
5. Raw capability tokens are never stored in the database, logs, analytics, or URL request lines.
6. The system is usable without accounts, passwords, email, or a third-party identity provider.
7. Abuse is bounded with Turnstile, rate limits, size limits, and contributor caps.

## 2. Threat model

### Assets

| Asset | Sensitivity | Where it lives |
| --- | --- | --- |
| Message body before unlock | High | D1 only |
| Owner management capability | High | SHA-256 hash in D1; raw token only in owner's browser/link |
| Contributor capability | Medium | SHA-256 hash in D1; raw token in contributor's cookie/link |
| Invite capability | Medium | SHA-256 hash in D1; raw token in invite link |
| Calendar metadata | Low/medium | D1; public to link holders |
| Availability | Medium | Cloudflare Workers/D1 |

### Actors

- Anonymous visitor with a calendar link.
- Invited contributor with a valid invite or contributor cookie.
- Malicious invited contributor.
- Calendar host.
- External attacker/bot without a link.
- Platform operator (Cloudflare) and anyone with account access.

### Threats and mitigations

| # | Threat | Mitigation |
| --- | --- | --- |
| T-01 | Guess a calendar's public id | 128-bit random `public_id` (22 base64url chars); no sequential ids in URLs |
| T-02 | Guess an owner/invite/contributor token | 256-bit CSPRNG tokens; rate-limited exchange; hashes only at rest |
| T-03 | Steal a token from logs/analytics | Tokens delivered in URL fragment; no token in HTTP request line, query, or `Referer`; no token logging; no analytics on app pages |
| T-04 | XSS reads cookie | `HttpOnly` cookies; React escaping; no `dangerouslySetInnerHTML`; strict CSP except Next's inline hydration scripts (documented residual risk) |
| T-05 | CSRF creates/edits data | `SameSite=Lax` cookies + exact `Origin` check + JSON content type + `Sec-Fetch-Site` check; no GET mutations |
| T-06 | Replay a Turnstile token | Siteverify server-side; 300-second tokens; single-use by design; rate limits plus DB uniqueness handle the eventual-consistency window |
| T-07 | Race two contributors onto one day | Unique `calendar_day_id` + guarded `INSERT … ON CONFLICT DO NOTHING RETURNING` |
| T-08 | Client manipulates date to read early | All unlock checks in SQL/API; client clock never used; locked bodies never selected |
| T-09 | SQL injection | Prepared statements with bound parameters; no string interpolation |
| T-10 | Spam/bot calendar creation | Turnstile + rate limit + input limits |
| T-11 | Contributor impersonation | Display names are not identities; author is the server-side contributor row, not a client-supplied name |
| T-12 | Invite leaked publicly | Invite only grants join; host can rotate it; existing contributors unaffected |
| T-13 | Owner token lost | No recovery by design; host must save the management link. UI shows this warning clearly |
| T-14 | Contributor token lost | One-time recovery link at join; otherwise rejoin via invite (duplicate-name rules apply) |
| T-15 | Database dump reveals messages | D1 encryption at rest; not end-to-end encrypted; operator/account compromise remains a residual risk |
| T-16 | Denial of service / quota exhaustion | Rate limits, Turnstile, small payloads, free-plan hard stops; no expensive endpoints |

## 3. Capability model

There are four authorization capabilities:

| Capability | Possession grants | Stored as | Lifetime |
| --- | --- | --- | --- |
| Calendar public id | Read unlocked messages | Plain `public_id` (not a secret in the auth sense) | Life of calendar |
| Owner token | Full management of one calendar | SHA-256 hash | Until owner rotates/abandons |
| Invite token | Join one calendar as a contributor | SHA-256 hash | Until host rotates invite |
| Contributor token | Read/edit own messages; read unlocked public content | SHA-256 hash | 180-day cookie; recovery link does not expire by default |

There is no "user" entity. A capability is scoped to exactly one calendar. A contributor token for calendar A cannot authorize anything in calendar B; every query joins through `calendar_id`.

### Token generation

```ts
const bytes = crypto.getRandomValues(new Uint8Array(32)); // 256 bits
const token = base64url(bytes);                            // 43 chars
const hash = sha256Hex(token);                             // 64 hex chars
```

- `crypto.getRandomValues` is the platform CSPRNG in Workers.
- 256 bits makes online guessing infeasible; rate limits are defense-in-depth, not the primary control.
- Public calendar ids use 16 random bytes (128 bits, 22 chars).
- Tokens are compared by looking up their hash in a unique index. Because tokens have full entropy, a fast SHA-256 is appropriate; password hashing (bcrypt/Argon2) is unnecessary and would burn the Worker's CPU budget.
- Raw tokens are returned to the browser exactly once, in the response that creates them. The database stores only hashes.

### Token transport

Capability links use the **URL fragment** on a dedicated, script-minimal claim page. Browsers never send the fragment in HTTP requests:

```
https://friendvent.example/claim#owner=<token>
https://friendvent.example/claim#join=<token>
https://friendvent.example/claim#contrib=<token>
```

Flow:

1. The browser loads `/claim`, a first-party page with no Turnstile, analytics, or other third-party scripts.
2. First-party JavaScript reads `location.hash`, POSTs the token to `/api/auth/owner`, `/api/auth/invite`, or `/api/auth/contributor`.
3. The server hashes the token, looks it up, and sets the appropriate `HttpOnly` cookie.
4. JavaScript calls `history.replaceState` to remove the fragment and navigates to the clean page (`/manage`, `/join`, or `/contribute`).

Why this is better than `/m/<token>`:

- The token never appears in a request line, Cloudflare/CDN request logs, `Referer`, browser history after replacement, or analytics.
- A link preview or screenshot still contains the token, so the UI must warn users to treat links as secrets.

Tradeoffs:

- JavaScript is required for the first link opening. This is acceptable for an interactive app.
- Some messaging clients may strip fragments from link previews; the full URL still works when tapped.
- A token remains in the browser's memory while the exchange runs. Only first-party code is loaded on the claim page.

### Recovery behavior

- **Owner:** the management link is the only recovery. It is displayed once at creation and can be re-displayed only while the owner cookie is valid (rotate owner token endpoint, post-MVP). If both cookie and link are lost, management access is lost. This is intentional and must be stated in the UI.
- **Contributor:** a recovery link is returned once at join. The contributor cookie lasts 180 days. A contributor who loses both can rejoin through the invite; the display-name uniqueness rule may require a different name, and their previous messages remain attributed to the old contributor row. Per-contributor recovery reset is post-MVP.
- **Invite:** the host can rotate the invite at any time. Old invite links stop working immediately; existing contributors continue to work.

## 4. Cookie design

| Cookie | Value | Flags | Max-Age | Purpose |
| --- | --- | --- | --- | --- |
| `__Host-fv_owner` | Raw owner token | `HttpOnly; Secure; SameSite=Lax; Path=/` | 180 days | Manage one calendar |
| `__Host-fv_contrib` | Raw contributor token | `HttpOnly; Secure; SameSite=Lax; Path=/` | 180 days | Contribute to one calendar |
| `__Host-fv_invite` | Raw invite token | `HttpOnly; Secure; SameSite=Lax; Path=/` | 1 hour | Complete the join form after the invite exchange |

Rules:

- `__Host-` requires `Secure`, `Path=/`, and no `Domain`; it prevents a sibling subdomain from overwriting the cookie.
- `HttpOnly` prevents JavaScript (and therefore XSS payloads) from reading the capability.
- `SameSite=Lax` allows top-level navigation links while blocking cross-site subrequests that carry the cookie.
- No `Domain` attribute.
- Cookies are set only over HTTPS. Local development on `http://localhost` is treated as a secure context by modern browsers; if a browser rejects `Secure` cookies on localhost, use the OpenNext preview over HTTPS or a local TLS proxy. This must be verified as part of the local setup.
- Sign-out clears both owner/contributor and invite cookies with `Max-Age=0`.
- The raw token is stored only in the cookie. The server hashes it on every request; there is no server-side session table.
- The owner and contributor cookies each hold **one active capability**. Opening another management or invite link replaces that role's cookie. A host managing multiple calendars switches by reopening the saved management link for the desired calendar; this limitation is acceptable for the MVP and is visible in the link-saving warnings.

## 5. Authorization matrix

| Endpoint / action | Public | Contributor cookie | Owner cookie | Rules |
| --- | --- | --- | --- | --- |
| `GET /api/calendars/:publicId` | Yes | Yes | Yes | Returns calendar metadata, all day statuses, and **only unlocked** message bodies |
| `POST /api/auth/owner` | Yes (token body) | — | — | Rate-limited; sets owner cookie if hash matches |
| `POST /api/auth/invite` | Yes (token body) | — | — | Rate-limited; sets 1-hour invite cookie if hash matches |
| `POST /api/auth/contributor` | Yes (token body) | — | — | Rate-limited; sets contributor cookie if hash matches |
| `GET /api/invite` | No | Invite cookie | — | Returns calendar preview for the join page |
| `POST /api/calendars` | Yes + Turnstile | — | — | Creates calendar; sets owner cookie; returns one-time links |
| `GET /api/owner/calendar` | No | No | Yes | Owner's calendar only; all messages and contributor names; never returns tokens/hashes |
| `PATCH /api/owner/calendar` | No | No | Yes | Title/description/status only; dates and day count immutable after creation |
| `POST /api/owner/invite` | No | No | Yes | Returns a new invite link once; invalidates old invite |
| `POST /api/owner/messages` | No | No | Yes | Owner claims an open future day |
| `POST /api/join` | Invite cookie + Turnstile | — | — | Creates contributor for the invite's calendar |
| `GET /api/contributor/me` | No | Yes | — | Contributor's calendar, own messages, day availability |
| `POST /api/contributor/messages` | No | Yes + Turnstile | — | Claims an open future day |
| `PATCH /api/contributor/messages/:id` | No | Yes | — | Edits own message while still locked |

Authorization is always derived from the cookie's token hash, never from a client-supplied calendar id. A contributor can only see their own messages before unlock; the public endpoint is the only way to see other authors' unlocked messages.

## 6. Server-side daily unlock

`unlock_date` is a civil date in the calendar's IANA timezone. It is computed at calendar creation:

```
unlock_date(day N) = start_date + (N - 1) days
```

On every read:

```ts
function todayInTimeZone(timeZone: string, now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)!.value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}
```

Rules:

- The server calls this function; the client's `Date` is never trusted.
- Public reads use `WHERE d.unlock_date <= ?` with the server-computed today. Locked bodies are filtered in SQL.
- The owner may read all messages before unlock; that is the management view.
- Contributors may read their own message before unlock.
- There is no cron job and no stored "revealed" flag. The date comparison is the single source of truth, so the system is stateless with respect to reveal time.
- DST/travel edge cases: a civil date in the calendar's timezone is unambiguous; midnight local is the boundary. If the host changes the timezone after creation, the behavior would change; timezone and start date are immutable after creation in the MVP.
- If all days are in the past, the calendar is fully unlocked. Creation validates a sane date window (within ±1 year) to prevent accidental all-unlocked calendars.

## 7. Atomic message submission

The claim is one guarded SQL statement (see [database §5.2](03-database-schema-and-migrations.md#52-claim-a-day-concurrent-safe)):

- Contributor identity comes from the cookie, not the request body.
- The statement joins `calendar_days`, `contributors`, and `calendars`.
- It requires `unlock_date > today`, so revealed days cannot be back-filled.
- The unique `calendar_day_id` index makes the write safe under concurrency.
- The API returns 409 if no row is returned, without revealing whether the day was taken, the contributor was invalid, or the calendar was archived.

Edits use a guarded `UPDATE` requiring `author_contributor_id = cookie contributor` and `unlock_date > today`. Owner messages use the owner cookie and `author_contributor_id = NULL`, with `author_name` snapshotted from the calendar's host name.

## 8. Turnstile

Protected actions: **create calendar**, **join**, **submit message**. Token exchange and reads are rate-limited but not Turnstile-protected (the token itself is the credential and has 256 bits of entropy).

Server verification:

1. Require a non-empty token.
2. POST to `https://challenges.cloudflare.com/turnstile/v0/siteverify` with `secret`, `response`, and `remoteip` (from `CF-Connecting-IP`).
3. Require `success === true`.
4. Require the expected `action` (`create_calendar`, `join_calendar`, `submit_message`).
5. Require `hostname` to match the request hostname (without port).
6. Fail closed on network errors, missing secret, or malformed responses.

Rules:

- The secret is a Worker secret; never in source or client bundles.
- Test keys are allowed only when `NEXTJS_ENV=development`. The documented test secret fails closed in every other environment; the production build must also fail closed if the secret/site key is missing. Dummy test tokens do not carry `action` or `hostname`, so those checks are skipped only on the explicit development test-secret path.
- Tokens expire after 300 seconds and are intended for single use. Reuse detection is eventually consistent, so the database uniqueness constraint and rate limits are the real duplicate-submission controls.
- The widget is rendered client-side with `action` and the production site key. The Turnstile script is loaded only on forms that need it.
- Do not trust the client-side `success` callback as authorization; the server always verifies.

## 9. Rate limiting

Workers Rate Limiting bindings are free, approximate, and counted per Cloudflare location. They are an abuse filter, not an accounting system.

| Binding | Applied to | Key | Limit |
| --- | --- | --- | --- |
| `RL_CREATE` | `POST /api/calendars` | IP + route | 5 per 60 s |
| `RL_JOIN` | `POST /api/join`, `POST /api/auth/*` | IP + route | 10 per 60 s |
| `RL_WRITE` | message create/edit and owner mutations | contributor id or calendar id | 20 per 60 s |
| `RL_PUBLIC` | public read, invite info, owner/contributor dashboard reads | IP or actor id | 120 per 60 s |

- Keys use the actor (contributor id) where one exists, per Cloudflare's guidance. IP-based keys are used only where the user is anonymous.
- IPs are not persisted by Friendvent. They are passed to Turnstile and used transiently as rate-limit keys.
- A 429 response includes `Retry-After`.
- Strict global quotas are not required for this product. If a strict limit is ever needed, a SQLite-backed Durable Object is the Cloudflare-recommended tool, but that is explicitly out of scope.

## 10. CSRF, CORS, and HTTP headers

Every state-changing request must pass:

1. **Method:** `POST`/`PATCH`/`DELETE` only; no mutations on `GET`.
2. **Origin:** `Origin` header exactly equals the request origin. Missing or mismatched → 403.
3. **Fetch metadata:** if `Sec-Fetch-Site` is present, it must be `same-origin`.
4. **Content type:** `application/json` when a request has a body. HTML form posts are rejected; bodyless authenticated actions (such as invite rotation) still require the Origin check.
5. **Cookie:** `SameSite=Lax` plus the capability check.
6. **Turnstile** on the protected write routes listed above.

CORS is not enabled: no `Access-Control-Allow-Origin` header, so browsers cannot read API responses cross-origin.

Response headers:

```
Cache-Control: no-store
Content-Type: application/json; charset=utf-8
X-Content-Type-Options: nosniff
Referrer-Policy: no-referrer
Permissions-Policy: camera=(), microphone=(), geolocation=(), interest-cohort=()
X-Frame-Options: DENY
Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com https://static.cloudflareinsights.com; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self' https://challenges.cloudflare.com https://cloudflareinsights.com; frame-src https://challenges.cloudflare.com; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; object-src 'none'
```

Notes and residual risk:

- Next.js injects inline hydration scripts. Without per-request nonces (which would force dynamic rendering and add CPU), `'unsafe-inline'` is required for scripts. React escaping and the absence of `dangerouslySetInnerHTML` remain the primary XSS defenses. A nonce-based CSP is a post-MVP hardening item if the CPU budget allows.
- The static `/claim` page has a stricter same-origin-only CSP in `public/_headers`: no Turnstile, analytics, third-party frames, or third-party scripts. This preserves the fragment-exchange boundary even if a future global CSP is loosened.
- `frame-ancestors 'none'` and `X-Frame-Options: DENY` prevent clickjacking; the Turnstile iframe is allowed via `frame-src`.
- HSTS is set only once a custom domain is in use. On a shared `workers.dev` parent, `includeSubDomains` is intentionally omitted.
- `public/_headers` applies the same baseline to static assets; `next.config.ts` headers apply to Next-rendered responses.

## 11. Logging and analytics privacy

Application logging rules:

- Log only: event name, HTTP status, route pattern, duration, error code.
- Never log: message bodies, titles, display names, tokens, token hashes, cookies, invite links, IP addresses, request bodies, or full URLs with fragments.
- Errors return generic codes to clients; SQL errors are mapped to `internal_error` without details.
- Workers Logs is enabled for sanitized application logs only (free plan: 0.5 GB/day ingestion, 7-day retention as of 2026-12). Automatic invocation logs and traces are disabled because traces can capture binding/query attributes, and query strings are redacted. No third-party log drain or error-tracking SDK is used.

Analytics rules:

- Cloudflare Web Analytics is loaded **only on the landing page**, not on `/claim`, `/c/*`, `/manage`, `/join`, `/contribute`, or `/api/*`.
- If Cloudflare's automatic zone-level injection is enabled, it must be excluded on those paths; the preferred setup is the manual landing-only beacon.
- No custom events, no message content, no calendar ids, no tokens.
- Cloudflare Web Analytics is cookieless and privacy-first. Even so, app pages are excluded so private paths are never a dimension.
- CSP allows only `static.cloudflareinsights.com` (script) and `cloudflareinsights.com` (beacon POST).

## 12. Abuse and content controls

- Max 50 contributors per calendar, enforced by a guarded insert that counts contributors.
- Max 2,000 characters per message, 80 per title, 500 per description, 40 per display name.
- JSON request bodies are capped at 16 KB before parsing; rate limiting and authentication checks run before body parsing on protected routes.
- Max 31 days per calendar.
- One message per day, enforced by the database.
- Host can rotate the invite and archive the calendar; archiving blocks public access and new writes while retaining owner access.
- No public search, directory, or anonymous posting endpoint.
- No media uploads in the MVP, so there is no content-type or file-scanning surface.
- Contributor status supports future revocation; the MVP exposes rotate/archive rather than per-contributor removal.

## 13. Key and secret management

| Secret | Storage | Rotation |
| --- | --- | --- |
| `TURNSTILE_SECRET_KEY` | `wrangler secret put` (production), `.dev.vars` (local, test key) | Rotate in Turnstile dashboard + `wrangler secret put`; no data migration |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Build environment (public) | Rotate widget; rebuild |
| `NEXT_PUBLIC_CF_WEB_ANALYTICS_TOKEN` | Build environment (public) | Rotate beacon token; rebuild |
| Cloudflare API token for CI | Workers Builds secret store | Rotate on exposure; least privilege (Workers Scripts/D1 edit) |

- `.dev.vars`, `.env.local`, `.wrangler/`, and `.open-next/` are gitignored.
- No secret is ever embedded in a client component or returned by an API.
- The owner/invite/contributor tokens are not "secrets" in the environment sense; they are per-calendar capabilities generated at runtime.

## 14. Security acceptance checklist

- [ ] No raw token column, log line, analytics event, or URL query string.
- [ ] All cookies use `__Host-`, `HttpOnly`, `Secure`, `SameSite=Lax`, `Path=/`.
- [ ] Every mutation checks Origin and JSON content type.
- [ ] Every owner/contributor route derives identity from the cookie and scopes by calendar.
- [ ] Daily unlock is enforced in SQL, not in React.
- [ ] Duplicate day claims fail atomically under a concurrency test.
- [ ] Message edits after unlock fail even if the client sends the request manually.
- [ ] Turnstile verification is server-side and fails closed when the secret is missing.
- [ ] Rate limits are applied to create, join, writes, and public reads.
- [ ] CSP, frame-ancestors, nosniff, and referrer policy are present on HTML and API responses.
- [ ] No message body appears in Workers Logs during an end-to-end test.
- [ ] Web Analytics beacon is absent from all app routes.
- [ ] D1 `PRAGMA foreign_key_check` is clean.
- [ ] A lost-owner-link warning is visible at creation and in the management UI.
