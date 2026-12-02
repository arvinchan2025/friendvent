import type { NextRequest } from "next/server";
import {
  clearInviteCookie,
  requireInvite,
  setContributorCookie,
} from "@/lib/auth";
import { getEnv } from "@/lib/cloudflare";
import { apiErrors } from "@/lib/errors";
import {
  assertSameOrigin,
  getClientIp,
  json,
  parseJson,
  runApi,
} from "@/lib/http";
import { enforceRateLimit, rateLimitKey } from "@/lib/rate-limit";
import { createContributor } from "@/lib/repository";
import { randomId, randomToken, sha256Hex } from "@/lib/tokens";
import {
  TURNSTILE_ACTIONS,
  verifyRequestTurnstile,
} from "@/lib/turnstile";
import { joinCalendarSchema } from "@/lib/validation";

export async function POST(request: NextRequest) {
  return runApi(request, "POST /api/join", async () => {
    assertSameOrigin(request);
    const env = getEnv();

    await enforceRateLimit(
      env.RL_JOIN,
      rateLimitKey("join", getClientIp(request))
    );

    const calendar = await requireInvite(request, env.DB);
    const input = await parseJson(request, joinCalendarSchema);

    await verifyRequestTurnstile(
      request,
      env,
      input.turnstileToken,
      TURNSTILE_ACTIONS.joinCalendar
    );

    const contributorToken = randomToken();
    const created = await createContributor(env.DB, {
      id: randomId(),
      calendarId: calendar.id,
      displayName: input.displayName,
      tokenHash: await sha256Hex(contributorToken),
    });

    if (!created) throw apiErrors.conflict();

    const origin = new URL(request.url).origin;
    const response = json(
      {
        ok: true,
        calendar: {
          publicId: calendar.public_id,
          title: calendar.title,
        },
        contributor: { displayName: input.displayName },
        recoveryLink: `${origin}/claim#contrib=${contributorToken}`,
      },
      { status: 201 }
    );
    setContributorCookie(response, contributorToken);
    clearInviteCookie(response);
    return response;
  });
}
