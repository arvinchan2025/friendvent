# Friendvent — Deployment and Environment Configuration

- **Status:** Accepted
- **Date:** 2026-12-02
- **Runtime:** Cloudflare Workers (Free plan)
- **CI/CD:** Workers Builds (Linux) — required for reliable OpenNext builds

## 1. Environments

| Environment | Public URL | Worker | D1 | Turnstile | Analytics |
| --- | --- | --- | --- | --- | --- |
| Local | `http://localhost:3000` | `next dev` (bindings emulated) | Local Miniflare SQLite | Test keys | Disabled |
| Preview (optional) | `https://<version>-friendvent.<subdomain>.workers.dev` | Preview version of `friendvent` | Preview DB or production read-only snapshot | Test keys | Disabled |
| Production | `https://friendvent.<subdomain>.workers.dev` or custom domain | `friendvent` | `friendvent-db` | Production widget | Landing page only |

For the MVP, production only is acceptable. A separate staging Worker/database is optional; D1 Free includes 10 databases, so a `friendvent-staging` database is possible without cost.

## 2. Prerequisites

| Tool | Version | Notes |
| --- | --- | --- |
| Node.js | **22.12+** | Required by `@opennextjs/cloudflare` 1.20.x. `next dev` alone works on 20.9+, but the project standard is 22.12+. |
| npm | 10+ | Lockfile committed |
| Wrangler | 4.148+ (4.170 current) | Dev dependency |
| Cloudflare account | Free plan | No payment method required |
| Git repository | GitHub/GitLab | Required for Workers Builds; manual deploy also possible |
| WSL2/Linux | Optional | Only for local OpenNext builds; Workers Builds is preferred |

Node 22.12 is enforced by `package.json` `engines` and `.nvmrc`. Native Windows OpenNext builds are not supported; use Workers Builds or WSL2.

## 3. Cloudflare resources

Create only these resources for the MVP:

| Resource | Command / place | Cost |
| --- | --- | --- |
| Worker `friendvent` | Created on first deploy | Free |
| D1 database `friendvent-db` | `npx wrangler d1 create friendvent-db` | Free |
| Turnstile widget | Cloudflare dashboard → Turnstile | Free |
| Rate limit bindings | Declared in `wrangler.jsonc` | Free |
| Web Analytics site | Dashboard (optional) | Free |
| Workers Builds project | Dashboard → Workers → Connect Git | Free 3,000 min/month |

Do **not** create R2 buckets, KV namespaces, Queues, Durable Objects, or Cron Triggers. They are not part of this architecture.

### 3.1 Create D1 and wire the binding

```bash
npx wrangler login
npx wrangler d1 create friendvent-db
```

Copy the returned `database_id` into `wrangler.jsonc`:

```jsonc
"d1_databases": [
  {
    "binding": "DB",
    "database_name": "friendvent-db",
    "database_id": "<paste-the-uuid-here>",
    "migrations_dir": "migrations"
  }
]
```

Apply the initial migration **before** the first deploy:

```bash
npm run db:migrate:remote
```

### 3.2 Turnstile widget

1. Dashboard → Turnstile → Add site.
2. Add hostnames:
   - `localhost` (local development)
   - `<subdomain>.workers.dev` (production until a custom domain exists)
   - the custom domain, if one is added later
3. Copy the **site key** (public) and **secret key**.
4. Store the secret at runtime:

```bash
npx wrangler secret put TURNSTILE_SECRET_KEY
```

5. Put the site key in the build environment as `NEXT_PUBLIC_TURNSTILE_SITE_KEY`.
6. Use Cloudflare's test keys locally:
   - Site key (always passes): `1x00000000000000000000AA`
   - Secret key (always passes): `1x0000000000000000000000000000000AA`

Production must never fall back to test keys. If the site key or secret is missing, the protected form/API fails closed.

### 3.3 Web Analytics (optional)

- Preferred: leave Cloudflare's automatic Web Analytics injection **off** for the zone, set `NEXT_PUBLIC_CF_WEB_ANALYTICS_TOKEN`, and let the manual beacon load only on `/`.
- If automatic injection is enabled, add a rule excluding `/claim`, `/c/*`, `/manage`, `/join`, `/contribute`, and `/api/*`. The claim page must remain free of third-party scripts.
- Do not add custom events, message content, calendar ids, or tokens. App pages are intentionally excluded.

## 4. Configuration files

### 4.1 `wrangler.jsonc`

```jsonc
{
  "$schema": "node_modules/wrangler/config-schema.json",
  "name": "friendvent",
  "main": ".open-next/worker.js",
  "compatibility_date": "2026-12-02",
  "compatibility_flags": ["nodejs_compat"],
  "upload_source_maps": true,
  "assets": {
    "directory": ".open-next/assets",
    "binding": "ASSETS"
  },
  "d1_databases": [
    {
      "binding": "DB",
      "database_name": "friendvent-db",
      "database_id": "REPLACE_WITH_D1_DATABASE_ID",
      "migrations_dir": "migrations"
    }
  ],
  "ratelimits": [
    { "name": "RL_CREATE", "namespace_id": "74101", "simple": { "limit": 5, "period": 60 } },
    { "name": "RL_JOIN",   "namespace_id": "74102", "simple": { "limit": 10, "period": 60 } },
    { "name": "RL_WRITE",  "namespace_id": "74103", "simple": { "limit": 20, "period": 60 } },
    { "name": "RL_PUBLIC", "namespace_id": "74104", "simple": { "limit": 120, "period": 60 } }
  ],
  "observability": {
    "enabled": true,
    "redact_query_string": true,
    "logs": {
      "enabled": true,
      "invocation_logs": false,
      "head_sampling_rate": 1
    },
    "traces": {
      "enabled": false
    }
  }
}
```

Notes:

- `main` and `assets` are generated by OpenNext; do not point them elsewhere.
- `compatibility_date` must be ≥ 2024-09-23; use the current date.
- `nodejs_compat` is mandatory for OpenNext.
- Rate-limit `namespace_id` values are account-unique integers. They are not secrets.
- `observability` keeps sanitized application logs only. Automatic invocation logs and traces are disabled because traces can capture binding/query attributes; query strings are redacted. Free-plan ingestion is 0.5 GB/day (7-day retention as of 2026-12). See [security §11](04-authentication-and-security.md#11-logging-and-analytics-privacy).
- The `database_id` placeholder must be replaced before any remote command. Local development can use `--local` with a placeholder, but `wrangler types` and deploy validate the config.

### 4.2 `open-next.config.ts`

```ts
import { defineCloudflareConfig } from "@opennextjs/cloudflare";

export default defineCloudflareConfig();
```

This uses OpenNext's default configuration: prerendered routes are served from Workers Static Assets, and dynamic API routes work without an incremental cache. No R2, KV, D1, Durable Object, or Queue cache is configured. Do not enable ISR, PPR, or Cache Components in the MVP.

### 4.3 `next.config.ts`

```ts
import type { NextConfig } from "next";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // CSP and baseline security headers are defined inline here via headers()
  // and mirrored for static assets in public/_headers.
};

export default nextConfig;

initOpenNextCloudflareForDev();
```

`initOpenNextCloudflareForDev()` makes the local `DB` and rate-limit bindings available during `next dev`.

### 4.4 `package.json` scripts

```json
{
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "typecheck": "next typegen && tsc --noEmit",
    "test": "vitest run",
    "preview": "opennextjs-cloudflare build && opennextjs-cloudflare preview",
    "deploy": "opennextjs-cloudflare build && opennextjs-cloudflare deploy",
    "upload": "opennextjs-cloudflare build && opennextjs-cloudflare upload",
    "cf-typegen": "wrangler types --env-interface CloudflareEnv cloudflare-env.d.ts",
    "db:migrate:local": "wrangler d1 migrations apply friendvent-db --local",
    "db:migrate:remote": "wrangler d1 migrations apply friendvent-db --remote",
    "db:list:remote": "wrangler d1 migrations list friendvent-db --remote"
  }
}
```

`opennextjs-cloudflare build` invokes the package's `build` script (`next build`). Do not add a second `next build` to `preview`/`deploy`.

## 5. Environment variables and secrets

| Name | Visibility | Where | Purpose |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Public | Build env / `.env.local` | Renders the Turnstile widget |
| `TURNSTILE_SECRET_KEY` | Secret | `wrangler secret` / `.dev.vars` | Server-side siteverify |
| `NEXT_PUBLIC_CF_WEB_ANALYTICS_TOKEN` | Public | Build env / `.env.local` | Landing-page beacon (optional) |
| `NEXTJS_ENV` | Non-secret | `.dev.vars` | OpenNext local env selection; `development` locally |

Rules:

- `NEXT_PUBLIC_*` values are inlined at build time. Changing one requires a rebuild.
- **Do not deploy a bundle built locally with the test site key from `.env.local`.** Deploy through Workers Builds with the production site key, or verify the inlined value before running `wrangler deploy`. The test widget always passes and would disable Turnstile in production.
- The Turnstile secret is a runtime Worker secret; never put it in `wrangler.jsonc` `vars` or client code.
- `.dev.vars` and `.env.local` are gitignored. `.dev.vars.example` and `.env.example` document the required keys with test values only.
- The production build should fail closed if `TURNSTILE_SECRET_KEY` or the site key is absent. Use the test keys only when `NODE_ENV === "development"` or `NEXTJS_ENV === "development"`.

## 6. Deployment paths

### 6.1 Recommended: Workers Builds

1. Push the repository to GitHub/GitLab.
2. Cloudflare dashboard → Workers & Pages → Create → Connect to Git.
3. Select the repository and the `friendvent` Worker.
4. Build configuration:
   - **Build command:** `npx opennextjs-cloudflare build`
   - **Deploy command:** `npx wrangler deploy`
   - **Root directory:** repository root
   - **Environment variables:**
     - `NODE_VERSION=22.12.0`
     - `NEXT_PUBLIC_TURNSTILE_SITE_KEY=<production site key>`
     - `NEXT_PUBLIC_CF_WEB_ANALYTICS_TOKEN=<token>` (optional)
5. Add the runtime secret separately: `npx wrangler secret put TURNSTILE_SECRET_KEY` (or Dashboard → Worker → Settings → Variables).
6. Apply D1 migrations from a trusted machine **before** merging a schema-dependent change:

```bash
npm run db:list:remote
npm run db:migrate:remote
```

7. Trigger the build. Verify `/api/health` and a create/join/submit smoke test.

Workers Builds is Linux, which avoids the native Windows OpenNext issues. Free plan: 3,000 build minutes/month, one concurrent build, 20-minute timeout. A typical build should be 2–4 minutes.

### 6.2 Manual deploy from WSL2/Linux

```bash
nvm use            # reads .nvmrc (22.12+)
npm ci
npm run typecheck
npm test
npx opennextjs-cloudflare build
npx wrangler deploy
```

Native Windows PowerShell/Git Bash is not a supported OpenNext build environment. If WSL2 is unavailable, use Workers Builds. `next dev` remains fine on Windows.

### 6.3 Preview locally

```bash
npm run preview
```

This builds and serves the Worker runtime locally (Miniflare). It requires Node 22.12+ and a Linux/macOS/WSL2 environment. Use it to test bindings, cookies, and Worker behavior before deploying.

## 7. First-deploy checklist

- [ ] `wrangler.jsonc` has the real D1 `database_id`.
- [ ] `npm run db:migrate:remote` succeeded; `d1_migrations` lists `0001_initial.sql`.
- [ ] `TURNSTILE_SECRET_KEY` is set as a Worker secret.
- [ ] `NEXT_PUBLIC_TURNSTILE_SITE_KEY` is set in the build environment (production key).
- [ ] Turnstile widget hostnames include the Worker hostname and `localhost`.
- [ ] `npx opennextjs-cloudflare build` succeeds on Linux/Workers Builds.
- [ ] `npm run typecheck` and `npm test` pass.
- [ ] `/api/health` returns 200 with `{ "ok": true }`.
- [ ] Create a calendar; owner link opens the dashboard.
- [ ] Rotate the invite; old invite is rejected.
- [ ] Join with the new invite; contributor cookie is set.
- [ ] Submit a future message; duplicate submission to the same day returns 409.
- [ ] Move the calendar's start date into the past in a scratch DB; confirm the message is revealed only when `unlock_date <= today`.
- [ ] Worker logs contain no message bodies, tokens, or names.
- [ ] Web Analytics beacon is absent from `/manage`, `/join`, `/contribute`, and `/c/*`.

## 8. Rollback and recovery

### Code rollback

```bash
npx wrangler deployments list
npx wrangler rollback <deployment-id>
```

Rolling back code does **not** roll back D1 schema or data. Because migrations are forward-only:

- Deploy additive, backward-compatible migrations first.
- Keep the previous code compatible with the new schema for one deploy when possible.
- Never roll back code across a destructive migration without a data restore plan.

### Database recovery

- D1 Time Travel Free retains 7 days of point-in-time recovery (10 restores per 10 minutes per database). Use it for accidental writes.
- Export before risky migrations: `npx wrangler d1 export friendvent-db --remote --output backup-YYYYMMDD.sql`.
- Restore is a destructive operation on the target database; take a fresh export first and confirm with the user.

### Lost capability

- Owner link lost → no recovery; the calendar remains readable via the public link but cannot be managed. This is intentional.
- Invite leaked → rotate the invite.
- Contributor token leaked → the host can rotate the invite, but existing contributor tokens remain valid in the MVP. Archive the calendar if the exposure is serious. Per-contributor revocation is post-MVP.

## 9. Custom domain and DNS

- Current production URL: `https://friendvent.tinycompressor.com` (custom domain on the existing `tinycompressor.com` zone). `workers_dev=false`, so the `*.workers.dev` hostname is disabled.
- `*.workers.dev` is **not reachable from the current China network** (public DNS resolves it, but TCP connections reset/time out). Use the custom domain for sharing. Do not assume workers.dev works for mainland users.
- A custom domain requires a Cloudflare-managed zone (DNS/CDN free) and, if the domain is not already owned, a domain registration purchase. **Do not purchase a domain without user approval.**
- Bind it in `wrangler.jsonc` with `routes: [{ pattern: "friendvent.tinycompressor.com", custom_domain: true }]` or via Workers → Settings → Domains & Routes.
- Add the custom domain to the Turnstile widget hostnames. The site key does not need to be rebuilt; the Worker reads the request hostname at verification time.
- HSTS can be enabled after the custom domain is stable; do not use `includeSubDomains` on a shared `workers.dev` parent.
- DNS changes are outward-facing and should be confirmed before applying.

## 10. Observability and runbook

| Signal | Tool | Action |
| --- | --- | --- |
| 5xx / 1102 / 1027 | Workers metrics, `wrangler tail` | Check CPU/quota; see risk R-01 |
| D1 errors / limits | D1 metrics, dashboard | Check rows read/written; wait for daily reset or reduce load |
| Turnstile failures | Turnstile analytics (7-day free lookback) | Verify secret, hostname, action; check siteverify status |
| Rate limit spikes | 429 responses in Workers Logs | Tighten keys or limits if abuse is sustained |
| Build failures | Workers Builds logs | Reproduce on WSL2; check Node 22 and lockfile |
| Lost owner link | Support policy | Cannot recover; do not attempt to bypass hashes |

Useful commands:

```bash
npx wrangler tail friendvent --format pretty
npx wrangler d1 execute friendvent-db --remote --command "SELECT COUNT(*) FROM calendars"
npx wrangler d1 migrations list friendvent-db --remote
```

`wrangler tail` output is operational data; do not paste it into public issues if it contains calendar ids. Application code never logs message bodies or tokens.

## 11. Local development details

```bash
cp .dev.vars.example .dev.vars
cp .env.example .env.local
npx wrangler d1 migrations apply friendvent-db --local
npm run dev
```

- Local D1 state lives under `.wrangler/state`; delete that directory to reset the local database.
- `next dev` uses the local Miniflare D1 through `initOpenNextCloudflareForDev()`.
- Use Turnstile test keys; production keys must never be used locally. The test secret is accepted only when `NEXTJS_ENV=development`; any other environment fails closed.
- `npm run preview` runs the actual Worker runtime; use it for cookie/Turnstile/DB integration checks. Do not use `127.0.0.1` for the first browser test if Wrangler reports `localhost`; Origin and generated links follow the request host.
- On Windows, if `Secure` cookies on `http://localhost` are rejected by a browser, use the preview server behind HTTPS or a local TLS proxy. Verify in Chrome/Firefox before reporting a cookie bug.
