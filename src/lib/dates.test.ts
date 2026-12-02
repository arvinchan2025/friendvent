import { describe, expect, it } from "vitest";
import {
  addDaysISO,
  buildUnlockDates,
  isSaneStartDate,
  isValidIanaTimeZone,
  isValidISODate,
  todayInTimeZone,
} from "./dates";

describe("dates", () => {
  it("validates real civil dates", () => {
    expect(isValidISODate("2026-12-01")).toBe(true);
    expect(isValidISODate("2024-02-29")).toBe(true);
    expect(isValidISODate("2026-02-30")).toBe(false);
    expect(isValidISODate("2026-2-1")).toBe(false);
    expect(isValidISODate("not-a-date")).toBe(false);
  });

  it("adds days across leap years and year boundaries", () => {
    expect(addDaysISO("2024-02-28", 1)).toBe("2024-02-29");
    expect(addDaysISO("2025-02-28", 1)).toBe("2025-03-01");
    expect(addDaysISO("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDaysISO("2026-12-01", 23)).toBe("2026-12-24");
  });

  it("builds one unlock date per day", () => {
    const dates = buildUnlockDates("2026-12-01", 24);
    expect(dates).toHaveLength(24);
    expect(dates[0]).toBe("2026-12-01");
    expect(dates[23]).toBe("2026-12-24");
  });

  it("computes today in the calendar timezone, not UTC", () => {
    const instant = new Date("2026-12-01T15:30:00Z");
    expect(todayInTimeZone("UTC", instant)).toBe("2026-12-01");
    expect(todayInTimeZone("Asia/Tokyo", instant)).toBe("2026-12-02");
    expect(todayInTimeZone("America/New_York", instant)).toBe("2026-12-01");

    const nearMidnight = new Date("2026-12-01T23:30:00Z");
    expect(todayInTimeZone("America/Los_Angeles", nearMidnight)).toBe(
      "2026-12-01"
    );
    expect(todayInTimeZone("Pacific/Kiritimati", nearMidnight)).toBe(
      "2026-12-02"
    );
  });

  it("handles a DST transition date", () => {
    const before = new Date("2026-03-08T06:59:00Z");
    const after = new Date("2026-03-08T07:01:00Z");
    expect(todayInTimeZone("America/New_York", before)).toBe("2026-03-08");
    expect(todayInTimeZone("America/New_York", after)).toBe("2026-03-08");
  });

  it("validates IANA timezones", () => {
    expect(isValidIanaTimeZone("Europe/London")).toBe(true);
    expect(isValidIanaTimeZone("Mars/Olympus")).toBe(false);
    expect(isValidIanaTimeZone("")).toBe(false);
  });

  it("keeps start dates within one year of today", () => {
    const now = new Date("2026-12-02T12:00:00Z");
    expect(isSaneStartDate("2026-12-25", now)).toBe(true);
    expect(isSaneStartDate("2027-11-30", now)).toBe(true);
    expect(isSaneStartDate("2028-12-02", now)).toBe(false);
    expect(isSaneStartDate("2024-12-02", now)).toBe(false);
  });
});
