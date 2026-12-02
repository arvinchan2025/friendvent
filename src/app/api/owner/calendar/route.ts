import type { NextRequest } from "next/server";
import { requireOwner } from "@/lib/auth";
import { getEnv } from "@/lib/cloudflare";
import { todayInTimeZone } from "@/lib/dates";
import { apiErrors } from "@/lib/errors";
import {
  assertSameOrigin,
  json,
  parseJson,
  runApi,
} from "@/lib/http";
import { enforceRateLimit, rateLimitKey } from "@/lib/rate-limit";
import {
  getOwnerCalendarData,
  updateCalendarMetadata,
} from "@/lib/repository";
import { updateCalendarSchema } from "@/lib/validation";

export async function GET(request: NextRequest) {
  return runApi(request, "GET /api/owner/calendar", async () => {
    const env = getEnv();
    const calendar = await requireOwner(request, env.DB);
    await enforceRateLimit(
      env.RL_PUBLIC,
      rateLimitKey("owner-read", calendar.id)
    );
    const data = await getOwnerCalendarData(env.DB, calendar.id);
    const today = todayInTimeZone(calendar.timezone);
    const messageByDay = new Map(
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
        status: calendar.status,
        today,
      },
      days: data.days.map((day) => {
        const message = messageByDay.get(day.day_number);
        return {
          dayNumber: day.day_number,
          unlockDate: day.unlock_date,
          claimed: Boolean(message),
          message: message
            ? {
                id: message.id,
                body: message.body,
                authorName: message.author_name,
                isOwner: message.author_contributor_id === null,
                updatedAt: message.updated_at,
              }
            : null,
        };
      }),
      contributors: data.contributors.map((contributor) => ({
        displayName: contributor.display_name,
        status: contributor.status,
        createdAt: contributor.created_at,
        messageCount: data.messages.filter(
          (message) => message.author_contributor_id === contributor.id
        ).length,
      })),
      links: {
        public: `${new URL(request.url).origin}/c/${calendar.public_id}`,
      },
    });
  });
}

export async function PATCH(request: NextRequest) {
  return runApi(request, "PATCH /api/owner/calendar", async () => {
    assertSameOrigin(request);
    const env = getEnv();
    const calendar = await requireOwner(request, env.DB);

    await enforceRateLimit(
      env.RL_WRITE,
      rateLimitKey("owner-write", calendar.id)
    );
    const input = await parseJson(request, updateCalendarSchema);

    const updated = await updateCalendarMetadata(env.DB, calendar, input);
    if (!updated) throw apiErrors.notFound();

    return json({
      ok: true,
      calendar: {
        publicId: updated.public_id,
        title: updated.title,
        description: updated.description,
        status: updated.status,
        archivedAt: updated.archived_at,
      },
    });
  });
}
