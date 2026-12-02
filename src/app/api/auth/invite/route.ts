import type { NextRequest } from "next/server";
import { setInviteCookie } from "@/lib/auth";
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
import { findCalendarByInviteHash } from "@/lib/repository";
import { sha256Hex } from "@/lib/tokens";
import { tokenExchangeSchema } from "@/lib/validation";

export async function POST(request: NextRequest) {
  return runApi(request, "POST /api/auth/invite", async () => {
    assertSameOrigin(request);
    const env = getEnv();

    await enforceRateLimit(
      env.RL_JOIN,
      rateLimitKey("auth-invite", getClientIp(request))
    );
    const input = await parseJson(request, tokenExchangeSchema);

    const calendar = await findCalendarByInviteHash(
      env.DB,
      await sha256Hex(input.token)
    );
    if (!calendar) throw apiErrors.unauthorized();

    const response = json({
      ok: true,
      calendar: {
        publicId: calendar.public_id,
        title: calendar.title,
        ownerDisplayName: calendar.owner_display_name,
        timezone: calendar.timezone,
        startDate: calendar.start_date,
        dayCount: calendar.day_count,
      },
    });
    setInviteCookie(response, input.token);
    return response;
  });
}
