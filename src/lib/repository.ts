import { LIMITS } from "./validation";

export type CalendarStatus = "active" | "archived";
export type ContributorStatus = "active" | "revoked";

export type CalendarRow = {
  id: string;
  public_id: string;
  title: string;
  description: string;
  owner_display_name: string;
  timezone: string;
  start_date: string;
  day_count: number;
  status: CalendarStatus;
  created_at: string;
  updated_at: string;
  archived_at: string | null;
};

export type DayRow = {
  id: string;
  day_number: number;
  unlock_date: string;
};

export type DayAvailabilityRow = {
  day_number: number;
  unlock_date: string;
  claimed: number;
};

export type ContributorRow = {
  id: string;
  calendar_id: string;
  display_name: string;
  status: ContributorStatus;
  created_at: string;
};

export type ContributorSessionRow = ContributorRow & {
  calendar_public_id: string;
  calendar_title: string;
  calendar_description: string;
  calendar_owner_display_name: string;
  calendar_timezone: string;
  calendar_start_date: string;
  calendar_day_count: number;
  calendar_status: CalendarStatus;
};

export type MessageRow = {
  id: string;
  calendar_id: string;
  calendar_day_id: string;
  author_contributor_id: string | null;
  author_name: string;
  body: string;
  created_at: string;
  updated_at: string;
};

export type OwnerMessageRow = MessageRow & {
  day_number: number;
};

export type ContributorMessageRow = {
  id: string;
  body: string;
  created_at: string;
  updated_at: string;
  day_number: number;
  unlock_date: string;
};

export type PublicMessageRow = {
  day_number: number;
  body: string;
  author_name: string;
};

const CALENDAR_COLUMNS = `
  id, public_id, title, description, owner_display_name, timezone,
  start_date, day_count, status, created_at, updated_at, archived_at
`;

export async function findCalendarByPublicId(
  db: D1Database,
  publicId: string
): Promise<CalendarRow | null> {
  return db
    .prepare(
      `SELECT ${CALENDAR_COLUMNS}
       FROM calendars
       WHERE public_id = ? AND status = 'active'`
    )
    .bind(publicId)
    .first<CalendarRow>();
}

export async function findCalendarByOwnerHash(
  db: D1Database,
  ownerTokenHash: string
): Promise<CalendarRow | null> {
  return db
    .prepare(
      `SELECT ${CALENDAR_COLUMNS}
       FROM calendars
       WHERE owner_token_hash = ?`
    )
    .bind(ownerTokenHash)
    .first<CalendarRow>();
}

export async function findCalendarByInviteHash(
  db: D1Database,
  inviteTokenHash: string
): Promise<CalendarRow | null> {
  return db
    .prepare(
      `SELECT ${CALENDAR_COLUMNS}
       FROM calendars
       WHERE invite_token_hash = ? AND status = 'active'`
    )
    .bind(inviteTokenHash)
    .first<CalendarRow>();
}

export async function findContributorSessionByTokenHash(
  db: D1Database,
  contributorTokenHash: string
): Promise<ContributorSessionRow | null> {
  return db
    .prepare(
      `SELECT
         c.id, c.calendar_id, c.display_name, c.status, c.created_at,
         cal.public_id AS calendar_public_id,
         cal.title AS calendar_title,
         cal.description AS calendar_description,
         cal.owner_display_name AS calendar_owner_display_name,
         cal.timezone AS calendar_timezone,
         cal.start_date AS calendar_start_date,
         cal.day_count AS calendar_day_count,
         cal.status AS calendar_status
       FROM contributors c
       JOIN calendars cal ON cal.id = c.calendar_id
       WHERE c.token_hash = ? AND c.status = 'active'`
    )
    .bind(contributorTokenHash)
    .first<ContributorSessionRow>();
}

export type CreateCalendarRecord = {
  calendar: {
    id: string;
    publicId: string;
    title: string;
    description: string;
    ownerDisplayName: string;
    ownerTokenHash: string;
    inviteTokenHash: string;
    timezone: string;
    startDate: string;
    dayCount: number;
  };
  days: Array<{ id: string; dayNumber: number; unlockDate: string }>;
};

export async function createCalendar(
  db: D1Database,
  record: CreateCalendarRecord
): Promise<void> {
  const { calendar, days } = record;
  const statements = [
    db
      .prepare(
        `INSERT INTO calendars
           (id, public_id, title, description, owner_display_name,
            owner_token_hash, invite_token_hash, timezone, start_date, day_count)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        calendar.id,
        calendar.publicId,
        calendar.title,
        calendar.description,
        calendar.ownerDisplayName,
        calendar.ownerTokenHash,
        calendar.inviteTokenHash,
        calendar.timezone,
        calendar.startDate,
        calendar.dayCount
      ),
    ...days.map((day) =>
      db
        .prepare(
          `INSERT INTO calendar_days (id, calendar_id, day_number, unlock_date)
           VALUES (?, ?, ?, ?)`
        )
        .bind(day.id, calendar.id, day.dayNumber, day.unlockDate)
    ),
  ];
  await db.batch(statements);
}

export async function listDays(
  db: D1Database,
  calendarId: string
): Promise<DayRow[]> {
  const result = await db
    .prepare(
      `SELECT id, day_number, unlock_date
       FROM calendar_days
       WHERE calendar_id = ?
       ORDER BY day_number`
    )
    .bind(calendarId)
    .all<DayRow>();
  return result.results;
}

export async function getPublicCalendarData(
  db: D1Database,
  calendarId: string,
  today: string
): Promise<{ days: Array<{ day_number: number; unlock_date: string }>; messages: PublicMessageRow[] }> {
  const [daysResult, messagesResult] = await db.batch([
    db
      .prepare(
        `SELECT day_number, unlock_date
         FROM calendar_days
         WHERE calendar_id = ?
         ORDER BY day_number`
      )
      .bind(calendarId),
    db
      .prepare(
        `SELECT d.day_number, m.body, m.author_name
         FROM calendar_days d
         JOIN messages m ON m.calendar_day_id = d.id
         WHERE d.calendar_id = ? AND d.unlock_date <= ?
         ORDER BY d.day_number`
      )
      .bind(calendarId, today),
  ]);

  return {
    days: daysResult.results as Array<{ day_number: number; unlock_date: string }>,
    messages: messagesResult.results as PublicMessageRow[],
  };
}

export async function getOwnerCalendarData(
  db: D1Database,
  calendarId: string
): Promise<{
  calendar: CalendarRow | null;
  days: DayRow[];
  messages: OwnerMessageRow[];
  contributors: ContributorRow[];
}> {
  const [calendarResult, daysResult, messagesResult, contributorsResult] =
    await db.batch([
      db
        .prepare(
          `SELECT ${CALENDAR_COLUMNS}
           FROM calendars
           WHERE id = ?`
        )
        .bind(calendarId),
      db
        .prepare(
          `SELECT id, day_number, unlock_date
           FROM calendar_days
           WHERE calendar_id = ?
           ORDER BY day_number`
        )
        .bind(calendarId),
      db
        .prepare(
          `SELECT m.id, m.calendar_id, m.calendar_day_id,
                  m.author_contributor_id, m.author_name, m.body,
                  m.created_at, m.updated_at, d.day_number
           FROM messages m
           JOIN calendar_days d ON d.id = m.calendar_day_id
           WHERE m.calendar_id = ?
           ORDER BY d.day_number`
        )
        .bind(calendarId),
      db
        .prepare(
          `SELECT id, calendar_id, display_name, status, created_at
           FROM contributors
           WHERE calendar_id = ?
           ORDER BY created_at ASC`
        )
        .bind(calendarId),
    ]);

  return {
    calendar: (calendarResult.results[0] as CalendarRow | undefined) ?? null,
    days: daysResult.results as DayRow[],
    messages: messagesResult.results as OwnerMessageRow[],
    contributors: contributorsResult.results as ContributorRow[],
  };
}

export async function getContributorCalendarData(
  db: D1Database,
  contributorId: string,
  calendarId: string
): Promise<{
  days: DayAvailabilityRow[];
  messages: ContributorMessageRow[];
}> {
  const [daysResult, messagesResult] = await db.batch([
    db
      .prepare(
        `SELECT d.day_number, d.unlock_date,
                EXISTS (
                  SELECT 1 FROM messages m WHERE m.calendar_day_id = d.id
                ) AS claimed
         FROM calendar_days d
         WHERE d.calendar_id = ?
         ORDER BY d.day_number`
      )
      .bind(calendarId),
    db
      .prepare(
        `SELECT m.id, m.body, m.created_at, m.updated_at,
                d.day_number, d.unlock_date
         FROM messages m
         JOIN calendar_days d ON d.id = m.calendar_day_id
         WHERE m.author_contributor_id = ? AND d.calendar_id = ?
         ORDER BY d.day_number`
      )
      .bind(contributorId, calendarId),
  ]);

  return {
    days: daysResult.results as DayAvailabilityRow[],
    messages: messagesResult.results as ContributorMessageRow[],
  };
}

export async function claimContributorMessage(
  db: D1Database,
  input: {
    id: string;
    body: string;
    contributorId: string;
    calendarId: string;
    dayNumber: number;
    today: string;
  }
): Promise<boolean> {
  const row = await db
    .prepare(
      `INSERT INTO messages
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
         AND d.unlock_date > ?6
       ON CONFLICT (calendar_day_id) DO NOTHING
       RETURNING id`
    )
    .bind(
      input.id,
      input.body,
      input.contributorId,
      input.calendarId,
      input.dayNumber,
      input.today
    )
    .first<{ id: string }>();
  return row !== null;
}

export async function claimOwnerMessage(
  db: D1Database,
  input: {
    id: string;
    calendarId: string;
    dayNumber: number;
    authorName: string;
    body: string;
    today: string;
  }
): Promise<boolean> {
  const row = await db
    .prepare(
      `INSERT INTO messages
         (id, calendar_id, calendar_day_id, author_contributor_id, author_name, body)
       SELECT ?1, d.calendar_id, d.id, NULL, ?2, ?3
       FROM calendar_days d
       JOIN calendars cal
         ON cal.id = d.calendar_id
        AND cal.status = 'active'
       WHERE d.calendar_id = ?4
         AND d.day_number = ?5
         AND d.unlock_date > ?6
       ON CONFLICT (calendar_day_id) DO NOTHING
       RETURNING id`
    )
    .bind(
      input.id,
      input.authorName,
      input.body,
      input.calendarId,
      input.dayNumber,
      input.today
    )
    .first<{ id: string }>();
  return row !== null;
}

export async function updateContributorMessage(
  db: D1Database,
  input: {
    messageId: string;
    body: string;
    contributorId: string;
    today: string;
  }
): Promise<boolean> {
  const row = await db
    .prepare(
      `UPDATE messages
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
       RETURNING id`
    )
    .bind(input.body, input.messageId, input.contributorId, input.today)
    .first<{ id: string }>();
  return row !== null;
}

export async function createContributor(
  db: D1Database,
  input: {
    id: string;
    calendarId: string;
    displayName: string;
    tokenHash: string;
  }
): Promise<boolean> {
  const row = await db
    .prepare(
      `INSERT INTO contributors (id, calendar_id, display_name, token_hash)
       SELECT ?1, ?2, ?3, ?4
       WHERE (
         SELECT COUNT(*) FROM contributors
         WHERE calendar_id = ?2 AND status = 'active'
       ) < ${LIMITS.contributorsPerCalendar}
       ON CONFLICT DO NOTHING
       RETURNING id`
    )
    .bind(input.id, input.calendarId, input.displayName, input.tokenHash)
    .first<{ id: string }>();
  return row !== null;
}

export async function rotateInviteToken(
  db: D1Database,
  calendarId: string,
  inviteTokenHash: string
): Promise<boolean> {
  const row = await db
    .prepare(
      `UPDATE calendars
       SET invite_token_hash = ?1,
           updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       WHERE id = ?2
       RETURNING id`
    )
    .bind(inviteTokenHash, calendarId)
    .first<{ id: string }>();
  return row !== null;
}

export async function updateCalendarMetadata(
  db: D1Database,
  calendar: CalendarRow,
  input: { title?: string; description?: string; status?: CalendarStatus }
): Promise<CalendarRow | null> {
  const title = input.title ?? calendar.title;
  const description = input.description ?? calendar.description;
  const status = input.status ?? calendar.status;
  const archivedAt =
    status === "archived"
      ? calendar.status === "archived"
        ? calendar.archived_at
        : new Date().toISOString()
      : null;

  const row = await db
    .prepare(
      `UPDATE calendars
       SET title = ?1,
           description = ?2,
           status = ?3,
           archived_at = ?4,
           updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       WHERE id = ?5
       RETURNING ${CALENDAR_COLUMNS}`
    )
    .bind(title, description, status, archivedAt, calendar.id)
    .first<CalendarRow>();
  return row;
}

export async function getMessageById(
  db: D1Database,
  messageId: string
): Promise<MessageRow | null> {
  return db
    .prepare(
      `SELECT id, calendar_id, calendar_day_id, author_contributor_id,
              author_name, body, created_at, updated_at
       FROM messages
       WHERE id = ?`
    )
    .bind(messageId)
    .first<MessageRow>();
}
