/**
 * Civil-date helpers.
 *
 * Unlock dates are calendar-local dates (YYYY-MM-DD), never UTC instants.
 * The server computes "today" in the calendar's IANA timezone on every read.
 */

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 86_400_000;

export function isValidISODate(value: string): boolean {
  if (!ISO_DATE_RE.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function isValidIanaTimeZone(timeZone: string): boolean {
  if (!timeZone || timeZone.length > 64) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone }).format(new Date());
    return true;
  } catch {
    return false;
  }
}

export function todayInTimeZone(timeZone: string, now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const get = (type: string) => {
    const part = parts.find((entry) => entry.type === type);
    if (!part) throw new Error(`Unable to resolve ${type} in ${timeZone}`);
    return part.value;
  };
  return `${get("year")}-${get("month")}-${get("day")}`;
}

export function addDaysISO(date: string, days: number): string {
  if (!isValidISODate(date) || !Number.isInteger(days)) {
    throw new Error("invalid date arithmetic input");
  }
  const [year, month, day] = date.split("-").map(Number);
  const shifted = new Date(Date.UTC(year, month - 1, day + days));
  return shifted.toISOString().slice(0, 10);
}

export function buildUnlockDates(startDate: string, dayCount: number): string[] {
  if (!isValidISODate(startDate)) throw new Error("invalid start date");
  if (!Number.isInteger(dayCount) || dayCount < 1 || dayCount > 31) {
    throw new Error("invalid day count");
  }
  return Array.from({ length: dayCount }, (_, index) =>
    addDaysISO(startDate, index)
  );
}

/**
 * Keep creation dates within roughly one year of today. This avoids accidental
 * fully-unlocked or decade-long calendars without constraining normal use.
 */
export function isSaneStartDate(date: string, now: Date = new Date()): boolean {
  if (!isValidISODate(date)) return false;
  const [year, month, day] = date.split("-").map(Number);
  const start = Date.UTC(year, month - 1, day);
  const today = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate()
  );
  return Math.abs(start - today) <= 366 * DAY_MS;
}
