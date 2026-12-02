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
import { claimOwnerMessage } from "@/lib/repository";
import { randomId } from "@/lib/tokens";
import {
  TURNSTILE_ACTIONS,
  verifyRequestTurnstile,
} from "@/lib/turnstile";
import { createMessageSchema } from "@/lib/validation";

export async function POST(request: NextRequest) {
  return runApi(request, "POST /api/owner/messages", async () => {
    assertSameOrigin(request);
    const env = getEnv();
    const calendar = await requireOwner(request, env.DB);

    if (calendar.status !== "active") throw apiErrors.forbidden();

    await enforceRateLimit(
      env.RL_WRITE,
      rateLimitKey("owner-write", calendar.id)
    );
    const input = await parseJson(request, createMessageSchema);
    await verifyRequestTurnstile(
      request,
      env,
      input.turnstileToken,
      TURNSTILE_ACTIONS.submitMessage
    );

    const claimed = await claimOwnerMessage(env.DB, {
      id: randomId(),
      calendarId: calendar.id,
      dayNumber: input.dayNumber,
      authorName: calendar.owner_display_name,
      body: input.body,
      today: todayInTimeZone(calendar.timezone),
    });
    if (!claimed) throw apiErrors.conflict();

    return json({ ok: true }, { status: 201 });
  });
}
