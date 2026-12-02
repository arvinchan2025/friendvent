import { z } from "zod";
import { isSaneStartDate, isValidIanaTimeZone, isValidISODate } from "./dates";

export const LIMITS = {
  title: 80,
  description: 500,
  displayName: 40,
  messageBody: 2000,
  dayCountMax: 31,
  contributorsPerCalendar: 50,
  turnstileToken: 2048,
} as const;

const titleSchema = z.string().trim().min(1).max(LIMITS.title);
const descriptionSchema = z.string().trim().max(LIMITS.description);
const displayNameSchema = z.string().trim().min(1).max(LIMITS.displayName);
const messageBodySchema = z.string().trim().min(1).max(LIMITS.messageBody);

const timezoneSchema = z
  .string()
  .trim()
  .min(1)
  .max(64)
  .refine(isValidIanaTimeZone, "invalid timezone");

const startDateSchema = z
  .string()
  .refine(isValidISODate, "invalid date")
  .refine(isSaneStartDate, "date must be within one year of today");

const turnstileTokenSchema = z
  .string()
  .min(1)
  .max(LIMITS.turnstileToken);

export const createCalendarSchema = z
  .object({
    title: titleSchema,
    description: descriptionSchema.default(""),
    ownerDisplayName: displayNameSchema,
    timezone: timezoneSchema,
    startDate: startDateSchema,
    dayCount: z.number().int().min(1).max(LIMITS.dayCountMax),
    turnstileToken: turnstileTokenSchema,
  })
  .strict();

export const joinCalendarSchema = z
  .object({
    displayName: displayNameSchema,
    turnstileToken: turnstileTokenSchema,
  })
  .strict();

export const tokenExchangeSchema = z
  .object({
    token: z.string().min(20).max(256),
  })
  .strict();

export const createMessageSchema = z
  .object({
    dayNumber: z.number().int().min(1).max(LIMITS.dayCountMax),
    body: messageBodySchema,
    turnstileToken: turnstileTokenSchema,
  })
  .strict();

export const updateMessageSchema = z
  .object({
    body: messageBodySchema,
    // Edits are authenticated by the contributor cookie and rate-limited.
    // Turnstile is optional here to avoid forcing a challenge on every edit.
    turnstileToken: turnstileTokenSchema.optional(),
  })
  .strict();

export const updateCalendarSchema = z
  .object({
    title: titleSchema.optional(),
    description: descriptionSchema.optional(),
    status: z.enum(["active", "archived"]).optional(),
  })
  .strict()
  .refine(
    (value) =>
      value.title !== undefined ||
      value.description !== undefined ||
      value.status !== undefined,
    "at least one field is required"
  );

export type CreateCalendarInput = z.infer<typeof createCalendarSchema>;
export type JoinCalendarInput = z.infer<typeof joinCalendarSchema>;
export type TokenExchangeInput = z.infer<typeof tokenExchangeSchema>;
export type CreateMessageInput = z.infer<typeof createMessageSchema>;
export type UpdateMessageInput = z.infer<typeof updateMessageSchema>;
export type UpdateCalendarInput = z.infer<typeof updateCalendarSchema>;
