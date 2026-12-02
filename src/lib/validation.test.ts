import { describe, expect, it } from "vitest";
import {
  createCalendarSchema,
  createMessageSchema,
  joinCalendarSchema,
  tokenExchangeSchema,
  updateCalendarSchema,
  updateMessageSchema,
} from "./validation";

function dateDaysFromNow(days: number): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

const validCalendar = {
  title: "Our December",
  description: "Small notes for a small circle.",
  ownerDisplayName: "Alex",
  timezone: "Europe/London",
  startDate: dateDaysFromNow(20),
  dayCount: 24,
  turnstileToken: "test-token",
};

describe("validation", () => {
  it("accepts a valid calendar", () => {
    expect(createCalendarSchema.safeParse(validCalendar).success).toBe(true);
  });

  it("rejects an invalid timezone, date, or day count", () => {
    expect(
      createCalendarSchema.safeParse({
        ...validCalendar,
        timezone: "Mars/Olympus",
      }).success
    ).toBe(false);
    expect(
      createCalendarSchema.safeParse({
        ...validCalendar,
        startDate: "2026-02-30",
      }).success
    ).toBe(false);
    expect(
      createCalendarSchema.safeParse({ ...validCalendar, dayCount: 32 }).success
    ).toBe(false);
    expect(
      createCalendarSchema.safeParse({ ...validCalendar, dayCount: 0 }).success
    ).toBe(false);
  });

  it("strips whitespace and rejects empty text", () => {
    const parsed = createCalendarSchema.safeParse({
      ...validCalendar,
      title: "  December  ",
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) expect(parsed.data.title).toBe("December");

    expect(
      createCalendarSchema.safeParse({ ...validCalendar, title: "   " }).success
    ).toBe(false);
  });

  it("rejects unknown fields", () => {
    expect(
      createCalendarSchema.safeParse({
        ...validCalendar,
        isAdmin: true,
      }).success
    ).toBe(false);
  });

  it("validates join and token exchange inputs", () => {
    expect(
      joinCalendarSchema.safeParse({
        displayName: "Maya",
        turnstileToken: "token",
      }).success
    ).toBe(true);
    expect(
      joinCalendarSchema.safeParse({ displayName: "", turnstileToken: "t" })
        .success
    ).toBe(false);
    expect(tokenExchangeSchema.safeParse({ token: "short" }).success).toBe(
      false
    );
    expect(
      tokenExchangeSchema.safeParse({ token: "a".repeat(43) }).success
    ).toBe(true);
  });

  it("bounds message bodies", () => {
    expect(
      createMessageSchema.safeParse({
        dayNumber: 3,
        body: "Hello",
        turnstileToken: "token",
      }).success
    ).toBe(true);
    expect(
      createMessageSchema.safeParse({
        dayNumber: 3,
        body: "x".repeat(2001),
        turnstileToken: "token",
      }).success
    ).toBe(false);
    expect(
      createMessageSchema.safeParse({
        dayNumber: 32,
        body: "Hello",
        turnstileToken: "token",
      }).success
    ).toBe(false);
  });

  it("allows optional Turnstile on edits but requires a body", () => {
    expect(updateMessageSchema.safeParse({ body: "Edited" }).success).toBe(true);
    expect(updateMessageSchema.safeParse({ body: "" }).success).toBe(false);
  });

  it("requires at least one metadata field", () => {
    expect(updateCalendarSchema.safeParse({}).success).toBe(false);
    expect(
      updateCalendarSchema.safeParse({ title: "Renamed" }).success
    ).toBe(true);
    expect(
      updateCalendarSchema.safeParse({ status: "archived" }).success
    ).toBe(true);
    expect(
      updateCalendarSchema.safeParse({ status: "deleted" }).success
    ).toBe(false);
  });
});
