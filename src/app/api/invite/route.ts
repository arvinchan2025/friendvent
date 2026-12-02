import type { NextRequest } from "next/server";
import { requireInvite } from "@/lib/auth";
import { getEnv } from "@/lib/cloudflare";
import { getClientIp, json, runApi } from "@/lib/http";
import { enforceRateLimit, rateLimitKey } from "@/lib/rate-limit";

export async function GET(request: NextRequest) {
  return runApi(request, "GET /api/invite", async () => {
    const env = getEnv();
    await enforceRateLimit(
      env.RL_PUBLIC,
      rateLimitKey("invite-info", getClientIp(request))
    );

    const calendar = await requireInvite(request, env.DB);
    return json({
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
  });
}
