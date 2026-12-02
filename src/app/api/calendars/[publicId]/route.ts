import type { NextRequest } from "next/server";
import { getEnv } from "@/lib/cloudflare";
import { todayInTimeZone } from "@/lib/dates";
import { apiErrors } from "@/lib/errors";
import {
  getClientIp,
  json,
  runApi,
} from "@/lib/http";
import { enforceRateLimit, rateLimitKey } from "@/lib/rate-limit";
import {
  findCalendarByPublicId,
  getPublicCalendarData,
} from "@/lib/repository";

const PUBLIC_ID_RE = /^[A-Za-z0-9_-]{22}$/;

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ publicId: string }> }
) {
  return runApi(request, "GET /api/calendars/[publicId]", async () => {
    const env = getEnv();
    await enforceRateLimit(
      env.RL_PUBLIC,
      rateLimitKey("public-read", getClientIp(request))
    );

    const { publicId } = await context.params;
    if (!PUBLIC_ID_RE.test(publicId)) throw apiErrors.notFound();

    const calendar = await findCalendarByPublicId(env.DB, publicId);
    if (!calendar) throw apiErrors.notFound();

    const today = todayInTimeZone(calendar.timezone);
    const data = await getPublicCalendarData(env.DB, calendar.id, today);
    const messagesByDay = new Map(
      data.messages.map((message) => [message.day_number, message])
    );

    return json({
      calendar: {
        publicId: calendar.public_id,
        title: calendar.title,
        description: calendar.description,
        ownerDisplayName: calendar.owner_display_name,
        timezone: calendar.timezone,
        startDate: calendar.start_date,
        dayCount: calendar.day_count,
        today,
      },
      days: data.days.map((day) => {
        const unlocked = day.unlock_date <= today;
        const message = unlocked ? messagesByDay.get(day.day_number) : undefined;
        return {
          dayNumber: day.day_number,
          unlockDate: day.unlock_date,
          unlocked,
          message: message
            ? { body: message.body, authorName: message.author_name }
            : null,
        };
      }),
    });
  });
}
