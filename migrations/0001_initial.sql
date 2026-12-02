-- Friendvent initial schema.
-- D1 enforces foreign keys by default. Wrangler wraps each migration file in
-- an implicit transaction, so never add BEGIN/COMMIT here.
--
-- Raw capability tokens are never stored. Only SHA-256 hex hashes (64 chars)
-- are persisted. Unlock dates are civil dates (YYYY-MM-DD) in the calendar's
-- IANA timezone and are compared server-side.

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
