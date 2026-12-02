import type { NextRequest, NextResponse } from "next/server";
import { apiErrors } from "./errors";
import {
  findCalendarByInviteHash,
  findCalendarByOwnerHash,
  findContributorSessionByTokenHash,
  type CalendarRow,
  type ContributorSessionRow,
} from "./repository";
import { sha256Hex } from "./tokens";

export const OWNER_COOKIE = "__Host-fv_owner";
export const CONTRIBUTOR_COOKIE = "__Host-fv_contrib";
export const INVITE_COOKIE = "__Host-fv_invite";

const OWNER_MAX_AGE = 60 * 60 * 24 * 180;
const CONTRIBUTOR_MAX_AGE = 60 * 60 * 24 * 180;
const INVITE_MAX_AGE = 60 * 60;

const COOKIE_BASE = {
  httpOnly: true,
  secure: true,
  sameSite: "lax" as const,
  path: "/",
};

export function setOwnerCookie(response: NextResponse, token: string): void {
  response.cookies.set(OWNER_COOKIE, token, {
    ...COOKIE_BASE,
    maxAge: OWNER_MAX_AGE,
  });
}

export function setContributorCookie(response: NextResponse, token: string): void {
  response.cookies.set(CONTRIBUTOR_COOKIE, token, {
    ...COOKIE_BASE,
    maxAge: CONTRIBUTOR_MAX_AGE,
  });
}

export function setInviteCookie(response: NextResponse, token: string): void {
  response.cookies.set(INVITE_COOKIE, token, {
    ...COOKIE_BASE,
    maxAge: INVITE_MAX_AGE,
  });
}

export function clearOwnerCookie(response: NextResponse): void {
  response.cookies.set(OWNER_COOKIE, "", { ...COOKIE_BASE, maxAge: 0 });
}

export function clearContributorCookie(response: NextResponse): void {
  response.cookies.set(CONTRIBUTOR_COOKIE, "", { ...COOKIE_BASE, maxAge: 0 });
}

export function clearInviteCookie(response: NextResponse): void {
  response.cookies.set(INVITE_COOKIE, "", { ...COOKIE_BASE, maxAge: 0 });
}

export async function requireOwner(
  request: NextRequest,
  db: D1Database
): Promise<CalendarRow> {
  const token = request.cookies.get(OWNER_COOKIE)?.value;
  if (!token) throw apiErrors.unauthorized();
  const calendar = await findCalendarByOwnerHash(db, await sha256Hex(token));
  if (!calendar) throw apiErrors.unauthorized();
  return calendar;
}

export async function requireContributor(
  request: NextRequest,
  db: D1Database
): Promise<ContributorSessionRow> {
  const token = request.cookies.get(CONTRIBUTOR_COOKIE)?.value;
  if (!token) throw apiErrors.unauthorized();
  const contributor = await findContributorSessionByTokenHash(
    db,
    await sha256Hex(token)
  );
  if (!contributor) throw apiErrors.unauthorized();
  if (contributor.calendar_status !== "active") throw apiErrors.forbidden();
  return contributor;
}

export async function requireInvite(
  request: NextRequest,
  db: D1Database
): Promise<CalendarRow> {
  const token = request.cookies.get(INVITE_COOKIE)?.value;
  if (!token) throw apiErrors.unauthorized();
  const calendar = await findCalendarByInviteHash(db, await sha256Hex(token));
  if (!calendar) throw apiErrors.unauthorized();
  return calendar;
}
