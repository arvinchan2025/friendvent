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
import { updateContributorMessage } from "@/lib/repository";
import {
  TURNSTILE_ACTIONS,
  verifyRequestTurnstile,
} from "@/lib/turnstile";
import { updateMessageSchema } from "@/lib/validation";

const MESSAGE_ID_RE = /^[0-9a-f-]{36}$/;

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  return runApi(request, "PATCH /api/contributor/messages/[id]", async () => {
    assertSameOrigin(request);
    const env = getEnv();
    const contributor = await requireContributor(request, env.DB);

    await enforceRateLimit(
      env.RL_WRITE,
      rateLimitKey("contributor-write", contributor.id)
    );
    const input = await parseJson(request, updateMessageSchema);

    if (input.turnstileToken) {
      await verifyRequestTurnstile(
        request,
        env,
        input.turnstileToken,
        TURNSTILE_ACTIONS.submitMessage
      );
    }

    const { id } = await context.params;
    if (!MESSAGE_ID_RE.test(id)) throw apiErrors.notFound();

    const updated = await updateContributorMessage(env.DB, {
      messageId: id,
      body: input.body,
      contributorId: contributor.id,
      today: todayInTimeZone(contributor.calendar_timezone),
    });
    if (!updated) throw apiErrors.notFound();

    return json({ ok: true });
  });
}
