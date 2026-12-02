import type { NextRequest } from "next/server";
import { requireContributor } from "@/lib/auth";
import { getEnv } from "@/lib/cloudflare";
import { todayInTimeZone } from "@/lib/dates";
import { json, runApi } from "@/lib/http";
import { enforceRateLimit, rateLimitKey } from "@/lib/rate-limit";
import { getContributorCalendarData } from "@/lib/repository";

export async function GET(request: NextRequest) {
  return runApi(request, "GET /api/contributor/me", async () => {
    const env = getEnv();
    const contributor = await requireContributor(request, env.DB);
    await enforceRateLimit(
      env.RL_PUBLIC,
      rateLimitKey("contributor-read", contributor.id)
    );
    const today = todayInTimeZone(contributor.calendar_timezone);
    const data = await getContributorCalendarData(
      env.DB,
      contributor.id,
      contributor.calendar_id
    );
    const ownByDay = new Map(
      data.messages.map((message) => [message.day_number, message])
    );

    return json({
      calendar: {
        publicId: contributor.calendar_public_id,
        title: contributor.calendar_title,
        description: contributor.calendar_description,
        ownerDisplayName: contributor.calendar_owner_display_name,
        timezone: contributor.calendar_timezone,
        startDate: contributor.calendar_start_date,
        dayCount: contributor.calendar_day_count,
        today,
      },
      contributor: {
        displayName: contributor.display_name,
      },
      days: data.days.map((day) => {
        const mine = ownByDay.get(day.day_number);
        return {
          dayNumber: day.day_number,
          unlockDate: day.unlock_date,
          claimed: Boolean(day.claimed),
          canClaim: day.unlock_date > today && !day.claimed,
          mine: Boolean(mine),
          message: mine
            ? {
                id: mine.id,
                body: mine.body,
                updatedAt: mine.updated_at,
                editable: mine.unlock_date > today,
              }
            : null,
        };
      }),
    });
  });
}
