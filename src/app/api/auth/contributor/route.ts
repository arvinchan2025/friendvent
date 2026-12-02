import type { NextRequest } from "next/server";
import { setContributorCookie } from "@/lib/auth";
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
import { findContributorSessionByTokenHash } from "@/lib/repository";
import { sha256Hex } from "@/lib/tokens";
import { tokenExchangeSchema } from "@/lib/validation";

export async function POST(request: NextRequest) {
  return runApi(request, "POST /api/auth/contributor", async () => {
    assertSameOrigin(request);
    const env = getEnv();

    await enforceRateLimit(
      env.RL_JOIN,
      rateLimitKey("auth-contributor", getClientIp(request))
    );
    const input = await parseJson(request, tokenExchangeSchema);

    const contributor = await findContributorSessionByTokenHash(
      env.DB,
      await sha256Hex(input.token)
    );
    if (!contributor) throw apiErrors.unauthorized();
    if (contributor.calendar_status !== "active") throw apiErrors.forbidden();

    const response = json({
      ok: true,
      contributor: { displayName: contributor.display_name },
      calendar: {
        publicId: contributor.calendar_public_id,
        title: contributor.calendar_title,
      },
    });
    setContributorCookie(response, input.token);
    return response;
  });
}
