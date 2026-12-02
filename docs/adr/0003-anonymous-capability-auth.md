# ADR 0003 — Anonymous Capability Authentication

- **Status:** Accepted
- **Date:** 2026-12-02
- **Related:** [Authentication and security](../04-authentication-and-security.md)

## Context

Friendvent is used by friends and family for a short seasonal calendar. Requiring registration, passwords, email verification, or an external identity provider would add friction, collect personal data, and create recovery/support obligations. The product needs:

- A host who can manage one calendar.
- Invited contributors who can join and edit their own messages.
- Public readers who can see unlocked messages via a link.
- No account directory, email addresses, or cross-calendar identity.

## Decision

Use **anonymous bearer capabilities scoped to a single calendar**:

- 256-bit random owner, invite, and contributor tokens.
- Store only SHA-256 hashes in D1.
- Deliver tokens as `__Host-`, `HttpOnly`, `Secure`, `SameSite=Lax` cookies.
- Deliver initial capability links via the URL **fragment**, exchanged by first-party JavaScript for a cookie.
- Enforce all authorization server-side; a client-supplied id never grants access.
- No password, email, OAuth, or third-party auth service.

## Consequences

Positive:

- No personal data beyond a display name and message content.
- No password reset, email deliverability, or account takeover surface.
- Capabilities are scoped, revocable by rotation/archival, and hashed at rest.
- Fits the free tier; no external auth cost.

Negative / accepted:

- Links are secrets. Losing the owner link means losing management access; there is no recovery.
- A shared invite link can be forwarded; the host can rotate it, but existing contributors keep their tokens.
- Per-contributor revocation is post-MVP (schema supports `status='revoked'`).
- Fragment links require JavaScript for the first open and may be stripped by some link previews.
- No cross-device identity: each device must open the capability link or have the cookie.

## Alternatives rejected

| Alternative | Reason |
| --- | --- |
| Email magic links | Collects email, needs an email provider, adds deliverability/recovery complexity and possible cost |
| OAuth (Google/Apple) | Requires accounts and third-party identity; overkill for a friends' calendar |
| Passwords | Recovery, hashing, rate limiting, and breach risk without product value |
| Supabase Auth / Clerk / Auth0 | External dependency, cost/free-tier limits, and personal data not required by the product |

## Security requirements

- Raw tokens never stored; only hashes.
- Tokens in fragments, never query strings or server request lines.
- Cookies `HttpOnly`, `Secure`, `SameSite=Lax`, `__Host-`.
- Origin/CSRF checks on every mutation.
- Turnstile + rate limits on creation, join, and submission.
- Daily unlock enforced in SQL, not client code.
- No message content or tokens in logs/analytics.

## Review trigger

Revisit if the product adds multi-device account expectations, email notifications, or paid plans. Those changes may justify a proper identity layer; they also introduce privacy/cost gates.
