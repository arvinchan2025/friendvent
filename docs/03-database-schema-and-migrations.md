# Friendvent — Database Schema and Migration Strategy

- **Status:** Accepted
- **Date:** 2026-12-02
- **Database:** Cloudflare D1 (SQLite)
- **Source of truth:** [`migrations/0001_initial.sql`](../migrations/0001_initial.sql)

## 1. Principles

1. **One database, one binding.** The Worker receives a single `DB: D1Database` binding.
2. **Constraints do the security-critical work.** Uniqueness of a day's message, token hash uniqueness, foreign keys, length bounds, and status enums are enforced by SQLite, not only by application code.
3. **No interactive transactions.** D1 rejects `BEGIN`/`COMMIT`. Multi-statement atomicity uses `env.DB.batch([...])`; single-statement claims use guarded `INSERT … SELECT … ON CONFLICT … RETURNING`.
4. **No secrets at rest.** Raw owner, invite, and contributor tokens are never columns. Only SHA-256 hex hashes are stored.
5. **Forward-only migrations.** Every schema change is a new numbered SQL file recorded in D1's `d1_migrations` table.
6. **Civil dates, not instants.** Unlock dates are `YYYY-MM-DD` strings in the calendar's timezone. "Today" is computed per request in that timezone.
7. **No denormalized private content in logs or analytics.** D1 is the only place message bodies live.

## 2. Entity relationship diagram

```mermaid
erDiagram
    calendars ||--o{ calendar_days : "has 1..31"
    calendars ||--o{ contributors : "invites"
    calendars ||--o{ messages : "owns"
    calendar_days ||--o| messages : "holds at most 1"
    contributors ||--o{ messages : "authors"

    calendars {
        TEXT id PK
        TEXT public_id UK
        TEXT title
        TEXT description
        TEXT owner_display_name
        TEXT owner_token_hash UK
        TEXT invite_token_hash UK
        TEXT timezone
        TEXT start_date
        INTEGER day_count
        TEXT status
        TEXT created_at
        TEXT updated_at
        TEXT archived_at
    }

    calendar_days {
        TEXT id PK
        TEXT calendar_id FK
        INTEGER day_number
        TEXT unlock_date
    }

    contributors {
        TEXT id PK
        TEXT calendar_id FK
        TEXT display_name
        TEXT token_hash UK
        TEXT status
        TEXT created_at
    }

    messages {
        TEXT id PK
        TEXT calendar_id FK
        TEXT calendar_day_id FK,UK
        TEXT author_contributor_id FK
        TEXT author_name
        TEXT body
        TEXT created_at
        TEXT updated_at
    }
```

## 3. Canonical schema

```sql
-- migrations/0001_initial.sql
-- D1 enforces foreign keys by default. Do not add BEGIN/COMMIT here:
-- Wrangler applies each migration file in an implicit transaction.

CREATE TABLE calendars (
    id TEXT PRIMARY KEY,
    public_id TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    owner_display_name TEXT NOT NULL,
    owner_token_hash TEXT NOT NULL UNIQUE,
    invite_token_hash TEXT NOT NULL UNIQUE,
    timezone TEXT NOT NULL,
    start_date TEXT NOT NULL,
    day_count INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'active',
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    archived_at TEXT,
    CONSTRAINT ck_calendars_public_id CHECK (length(public_id) = 22),
    CONSTRAINT ck_calendars_title CHECK (length(title) BETWEEN 1 AND 80),
    CONSTRAINT ck_calendars_description CHECK (length(description) <= 500),
    CONSTRAINT ck_calendars_owner_name CHECK (length(owner_display_name) BETWEEN 1 AND 40),
    CONSTRAINT ck_calendars_owner_hash CHECK (length(owner_token_hash) = 64),
    CONSTRAINT ck_calendars_invite_hash CHECK (length(invite_token_hash) = 64),
    CONSTRAINT ck_calendars_timezone CHECK (length(timezone) BETWEEN 1 AND 64),
    CONSTRAINT ck_calendars_start_date CHECK (
        start_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'
    ),
    CONSTRAINT ck_calendars_day_count CHECK (day_count BETWEEN 1 AND 31),
    CONSTRAINT ck_calendars_status CHECK (status IN ('active', 'archived'))
) STRICT;

CREATE TABLE calendar_days (
    id TEXT PRIMARY KEY,
    calendar_id TEXT NOT NULL,
    day_number INTEGER NOT NULL,
    unlock_date TEXT NOT NULL,
    FOREIGN KEY (calendar_id) REFERENCES calendars(id) ON DELETE CASCADE,
    CONSTRAINT ck_days_id CHECK (length(id) = 36),
    CONSTRAINT ck_days_day_number CHECK (day_number BETWEEN 1 AND 31),
    CONSTRAINT ck_days_unlock_date CHECK (
        unlock_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'
    ),
    UNIQUE (calendar_id, day_number),
    UNIQUE (calendar_id, id)
) STRICT;

CREATE TABLE contributors (
    id TEXT PRIMARY KEY,
    calendar_id TEXT NOT NULL,
    display_name TEXT NOT NULL COLLATE NOCASE,
    token_hash TEXT NOT NULL UNIQUE,
    status TEXT NOT NULL DEFAULT 'active',
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    FOREIGN KEY (calendar_id) REFERENCES calendars(id) ON DELETE CASCADE,
    CONSTRAINT ck_contributors_id CHECK (length(id) = 36),
    CONSTRAINT ck_contributors_name CHECK (length(display_name) BETWEEN 1 AND 40),
    CONSTRAINT ck_contributors_hash CHECK (length(token_hash) = 64),
    CONSTRAINT ck_contributors_status CHECK (status IN ('active', 'revoked')),
    UNIQUE (calendar_id, display_name)
) STRICT;

CREATE TABLE messages (
    id TEXT PRIMARY KEY,
    calendar_id TEXT NOT NULL,
    calendar_day_id TEXT NOT NULL UNIQUE,
    author_contributor_id TEXT,
    author_name TEXT NOT NULL,
    body TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    FOREIGN KEY (calendar_id) REFERENCES calendars(id) ON DELETE CASCADE,
    FOREIGN KEY (calendar_day_id) REFERENCES calendar_days(id) ON DELETE CASCADE,
    FOREIGN KEY (calendar_id, calendar_day_id)
        REFERENCES calendar_days(calendar_id, id) ON DELETE CASCADE,
    FOREIGN KEY (author_contributor_id) REFERENCES contributors(id) ON DELETE SET NULL,
    CONSTRAINT ck_messages_id CHECK (length(id) = 36),
    CONSTRAINT ck_messages_author_name CHECK (length(author_name) BETWEEN 1 AND 40),
    CONSTRAINT ck_messages_body CHECK (length(body) BETWEEN 1 AND 2000)
) STRICT;

CREATE INDEX idx_calendar_days_calendar_unlock
    ON calendar_days (calendar_id, unlock_date);

CREATE INDEX idx_contributors_calendar
    ON contributors (calendar_id);

CREATE INDEX idx_messages_calendar
    ON messages (calendar_id);

CREATE INDEX idx_messages_author
    ON messages (author_contributor_id);
```

### Why these tables

| Table | Purpose | Key invariant |
| --- | --- | --- |
| `calendars` | One row per calendar; owner and active invite capability hashes; timezone and date window | `public_id` is unguessable; token hashes are unique and never raw tokens |
| `calendar_days` | Precomputed day rows with civil unlock dates | `(calendar_id, day_number)` unique; `unlock_date` is the authoritative unlock boundary |
| `contributors` | Per-calendar membership and display name | `(calendar_id, display_name)` unique, case-insensitive; one token hash per contributor |
| `messages` | The private content and its author snapshot | `calendar_day_id` unique → at most one message per day; composite FK keeps day and calendar aligned |

### Why one message per day

The public experience is a daily reveal. A unique constraint on `messages.calendar_day_id` is the simplest way to guarantee that two contributors cannot both claim the same day under concurrency. The app can use `ON CONFLICT (calendar_day_id) DO NOTHING` and inspect whether a row was returned.

A contributor may author more than one day. This is deliberately flexible; if the product later requires exactly one message per contributor, add a partial unique index on `(calendar_id, author_contributor_id)` after the MVP.

### Why timestamps are TEXT

SQLite has no native date type. ISO-8601 UTC strings sort lexicographically, are readable in the D1 dashboard, and avoid Unix-seconds conversion bugs. `unlock_date` and `start_date` are separate civil-date strings because they must be interpreted in the calendar's IANA timezone, not UTC.

## 4. Index and query plan

| Query | Access path | Rows touched (typical) |
| --- | --- | --- |
| Calendar by public id | unique `public_id` index | 1 |
| Owner session | unique `owner_token_hash` index | 1 |
| Contributor session | unique `token_hash` index | 1 |
| Days for a calendar | `idx_calendar_days_calendar_unlock` | ≤31 |
| Public unlocked messages | days index + unique message day | ≤31 |
| Contributor's messages | `idx_messages_author` | ≤31 |
| Owner messages | days by calendar + join messages | ≤31 |
| Claim a day | unique `(calendar_day_id)` / insert | 1 |
| Contributor name uniqueness | unique `(calendar_id, display_name)` | 1 |

All queries return at most a few dozen rows. The D1 Free plan allows 5 million rows read/day and 50 queries per Worker invocation; Friendvent uses one or two statements per endpoint.

## 5. Atomic patterns

### 5.1 Create calendar + days

The Worker generates the calendar id, public id, owner token, invite token, and all day ids, then executes one `batch()`:

```ts
await env.DB.batch([
  env.DB.prepare(
    `INSERT INTO calendars
       (id, public_id, title, description, owner_display_name,
        owner_token_hash, invite_token_hash, timezone, start_date, day_count)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(/* ... */),
  ...days.map((day) =>
    env.DB.prepare(
      `INSERT INTO calendar_days (id, calendar_id, day_number, unlock_date)
       VALUES (?, ?, ?, ?)`
    ).bind(day.id, calendarId, day.dayNumber, day.unlockDate)
  ),
]);
```

`batch()` is one SQLite transaction: either the calendar and every day exist, or nothing does.

### 5.2 Claim a day (concurrent-safe)

```sql
INSERT INTO messages
  (id, calendar_id, calendar_day_id, author_contributor_id, author_name, body)
SELECT ?1, d.calendar_id, d.id, c.id, c.display_name, ?2
FROM calendar_days d
JOIN contributors c
  ON c.id = ?3
 AND c.calendar_id = d.calendar_id
 AND c.status = 'active'
JOIN calendars cal
  ON cal.id = d.calendar_id
 AND cal.status = 'active'
WHERE d.calendar_id = ?4
  AND d.day_number = ?5
  AND d.unlock_date > ?6          -- must still be locked/future
ON CONFLICT (calendar_day_id) DO NOTHING
RETURNING id;
```

- The `JOIN` conditions enforce contributor membership, active status, and calendar status.
- `unlock_date > today` prevents back-filling an already revealed day.
- The unique constraint makes the claim atomic. Two simultaneous submissions produce one row; the loser gets no `RETURNING` row.
- No read-then-write race exists.

### 5.3 Edit a message before unlock

```sql
UPDATE messages
SET body = ?1,
    updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
WHERE id = ?2
  AND author_contributor_id = ?3
  AND EXISTS (
    SELECT 1
    FROM calendar_days d
    WHERE d.id = messages.calendar_day_id
      AND d.unlock_date > ?4
  )
RETURNING id;
```

If `RETURNING` is empty, the message either does not belong to the contributor, does not exist, or is already unlocked. The API returns a generic 404/403 so it does not reveal which condition failed.

### 5.4 Rotate invite

```sql
UPDATE calendars
SET invite_token_hash = ?1,
    updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
WHERE id = ?2
RETURNING id;
```

The owner is authenticated by cookie before this statement. Existing contributors keep their own tokens; only future joins using the old invite fail.

### 5.5 Public reveal query

```sql
-- Statement 1: all days, no content
SELECT day_number, unlock_date
FROM calendar_days
WHERE calendar_id = ?
ORDER BY day_number;

-- Statement 2: only unlocked messages
SELECT d.day_number, m.body, m.author_name
FROM calendar_days d
JOIN messages m ON m.calendar_day_id = d.id
WHERE d.calendar_id = ?
  AND d.unlock_date <= ?   -- today in calendar timezone
ORDER BY d.day_number;
```

Locked message bodies are filtered inside D1. A bug in the UI cannot reveal them because they never cross the network. The two statements can run in one `batch()`.

## 6. Migration workflow

### 6.1 Files

```
migrations/
  0001_initial.sql
  0002_add_example.sql   # future
```

- Sequential numeric prefix, lowercase snake_case description.
- One logical change per file.
- No `BEGIN`/`COMMIT`; Wrangler/D1 applies each file in an implicit transaction.
- No `PRAGMA foreign_keys = off`; use `PRAGMA defer_foreign_keys = on` only for table rebuilds, and resolve violations before the file ends.
- Never edit an applied migration. Add a new one.

### 6.2 Commands

```bash
# Create a new migration file (generates a timestamped name)
npx wrangler d1 migrations create friendvent-db add_feature

# See what is pending
npx wrangler d1 migrations list friendvent-db --local
npx wrangler d1 migrations list friendvent-db --remote

# Apply locally (Miniflare SQLite)
npm run db:migrate:local

# Apply to production (explicit gate, never inside the Workers build)
npm run db:migrate:remote
```

`wrangler d1 migrations apply` records applied files in `d1_migrations`. Each file is applied in order. If a statement fails, the transaction for that file rolls back and the migration is not recorded.

### 6.3 Rules for evolving the schema

| Change | Safe approach |
| --- | --- |
| Add a nullable column | `ALTER TABLE ... ADD COLUMN ...`; backfill in batches; then enforce in app |
| Add a NOT NULL column | Add nullable, backfill, then rebuild table or add a default; SQLite's `ALTER` is limited |
| Change a constraint | Create new table, copy rows, drop old, rename (inside one migration; use `PRAGMA defer_foreign_keys`) |
| Delete a column | Stop reading it first in a prior deploy; then rebuild the table in a later migration |
| Backfill many rows | Batch in separate statements/scripts; do not update hundreds of thousands of rows in one query |
| Rename | Prefer additive renames (new column + dual-write) for zero-downtime deploys |

Production migrations are applied **before** deploying code that depends on them. The reverse order only works for additive, backward-compatible migrations.

### 6.4 Local and remote databases

| Environment | Database | How |
| --- | --- | --- |
| Local | Miniflare SQLite under `.wrangler/state` | `npm run db:migrate:local` |
| Preview | Separate D1 database or a copy | `wrangler d1 migrations apply <preview-db> --remote` |
| Production | `friendvent-db` | `npm run db:migrate:remote` after review |

Use the **database name**, not the binding name, in migration commands. Bindings can change; database names cannot, and this avoids applying a migration to the wrong database.

## 7. Backup, recovery, and retention

- **Time Travel:** D1 Free retains 7 days of point-in-time recovery. Up to 10 restores per 10 minutes per database. This is the first recovery tool for accidental writes.
- **Logical export:** `wrangler d1 export friendvent-db --remote --output backup.sql` for periodic off-platform snapshots. Export before a destructive migration.
- **No soft-delete requirement in MVP:** archiving a calendar sets `status = 'archived'`; deleting is not exposed in the MVP UI. If hard delete is added, `ON DELETE CASCADE` removes days, contributors, and messages together.
- **Owner capability loss is not recoverable:** raw owner tokens are not stored. This is a deliberate security property, not a data-loss bug. Warn the host when the link is displayed.
- **Analytics and logs** never contain message bodies; they are not a backup.

## 8. Capacity estimate

Assumptions: 100 calendars/month, 24 days each, 20 contributors each, 30 messages each, 500 public reads per calendar.

| Metric | Per month | Free limit | Headroom |
| --- | --- | --- | --- |
| D1 storage | < 5 MB | 5 GB | ~1,000× |
| Rows written | ~12,000 | 3,000,000 (100k/day) | ~250× |
| Rows read | ~1,500,000 | 150,000,000 (5M/day) | ~100× |
| Worker requests | ~250,000 | 3,000,000 (100k/day) | ~12× |
| Worker CPU | Unknown; see risk R-01 | 10 ms/request | Measure before launch |

The schema is tiny. Database size, reads, and writes are not the constraint; CPU is.

## 9. Verification checklist

- [ ] `npm run db:migrate:local` succeeds on a clean `.wrangler/state`.
- [ ] Inserting a second message for the same `calendar_day_id` fails with a unique constraint.
- [ ] Inserting two contributors with the same display name in one calendar fails case-insensitively.
- [ ] Deleting a calendar cascades to days, contributors, and messages.
- [ ] A message for a day in another calendar is rejected by the composite foreign key.
- [ ] Public reveal SQL returns no body for `unlock_date > today`.
- [ ] `PRAGMA foreign_key_check` returns no rows after the initial migration and after each fixture.
- [ ] Time Travel restore has been exercised once on a scratch database.
