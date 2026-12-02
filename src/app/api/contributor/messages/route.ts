import type { NextRequest } from "next/server";
import { requireContributor } from "@/lib/auth";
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
import { claimContributorMessage } from "@/lib/repository";
import { randomId } from "@/lib/tokens";
import {
  TURNSTILE_ACTIONS,
  verifyRequestTurnstile,
} from "@/lib/turnstile";
import { createMessageSchema } from "@/lib/validation";

export async function POST(request: NextRequest) {
  return runApi(request, "POST /api/contributor/messages", async () => {
    assertSameOrigin(request);
    const env = getEnv();
    const contributor = await requireContributor(request, env.DB);

    await enforceRateLimit(
      env.RL_WRITE,
      rateLimitKey("contributor-write", contributor.id)
    );
    const input = await parseJson(request, createMessageSchema);
    await verifyRequestTurnstile(
      request,
      env,
      input.turnstileToken,
      TURNSTILE_ACTIONS.submitMessage
    );

    const claimed = await claimContributorMessage(env.DB, {
      id: randomId(),
      body: input.body,
      contributorId: contributor.id,
      calendarId: contributor.calendar_id,
      dayNumber: input.dayNumber,
      today: todayInTimeZone(contributor.calendar_timezone),
    });
    if (!claimed) throw apiErrors.conflict();

    return json({ ok: true }, { status: 201 });
  });
}
