import type { NextRequest } from "next/server";
import { setOwnerCookie } from "@/lib/auth";
import { getEnv } from "@/lib/cloudflare";
import { buildUnlockDates } from "@/lib/dates";
import {
  assertSameOrigin,
  getClientIp,
  json,
  parseJson,
  runApi,
} from "@/lib/http";
import { enforceRateLimit, rateLimitKey } from "@/lib/rate-limit";
import { createCalendar } from "@/lib/repository";
import { randomId, randomPublicId, randomToken, sha256Hex } from "@/lib/tokens";
import {
  TURNSTILE_ACTIONS,
  verifyRequestTurnstile,
} from "@/lib/turnstile";
import { createCalendarSchema } from "@/lib/validation";

export async function POST(request: NextRequest) {
  return runApi(request, "POST /api/calendars", async () => {
    assertSameOrigin(request);
    const env = getEnv();

    await enforceRateLimit(
      env.RL_CREATE,
      rateLimitKey("create", getClientIp(request))
    );
    const input = await parseJson(request, createCalendarSchema);
    await verifyRequestTurnstile(
      request,
      env,
      input.turnstileToken,
      TURNSTILE_ACTIONS.createCalendar
    );

    const calendarId = randomId();
    const publicId = randomPublicId();
    const ownerToken = randomToken();
    const inviteToken = randomToken();
    const unlockDates = buildUnlockDates(input.startDate, input.dayCount);

    await createCalendar(env.DB, {
      calendar: {
        id: calendarId,
        publicId,
        title: input.title,
        description: input.description,
        ownerDisplayName: input.ownerDisplayName,
        ownerTokenHash: await sha256Hex(ownerToken),
        inviteTokenHash: await sha256Hex(inviteToken),
        timezone: input.timezone,
        startDate: input.startDate,
        dayCount: input.dayCount,
      },
      days: unlockDates.map((unlockDate, index) => ({
        id: randomId(),
        dayNumber: index + 1,
        unlockDate,
      })),
    });

    const origin = new URL(request.url).origin;
    const response = json(
      {
        ok: true,
        calendar: {
          publicId,
          title: input.title,
          timezone: input.timezone,
          startDate: input.startDate,
          dayCount: input.dayCount,
        },
        links: {
          public: `${origin}/c/${publicId}`,
          owner: `${origin}/claim#owner=${ownerToken}`,
          invite: `${origin}/claim#join=${inviteToken}`,
        },
      },
      { status: 201 }
    );
    setOwnerCookie(response, ownerToken);
    return response;
  });
}
