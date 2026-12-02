import type { NextRequest } from "next/server";
import { requireOwner } from "@/lib/auth";
import { getEnv } from "@/lib/cloudflare";
import { apiErrors } from "@/lib/errors";
import { assertSameOrigin, json, runApi } from "@/lib/http";
import { enforceRateLimit, rateLimitKey } from "@/lib/rate-limit";
import { rotateInviteToken } from "@/lib/repository";
import { randomToken, sha256Hex } from "@/lib/tokens";

export async function POST(request: NextRequest) {
  return runApi(request, "POST /api/owner/invite", async () => {
    assertSameOrigin(request);
    const env = getEnv();
    const calendar = await requireOwner(request, env.DB);

    if (calendar.status !== "active") throw apiErrors.forbidden();

    await enforceRateLimit(
      env.RL_WRITE,
      rateLimitKey("owner-write", calendar.id)
    );

    const inviteToken = randomToken();
    const rotated = await rotateInviteToken(
      env.DB,
      calendar.id,
      await sha256Hex(inviteToken)
    );
    if (!rotated) throw apiErrors.notFound();

    return json(
      {
        ok: true,
        inviteLink: `${new URL(request.url).origin}/claim#join=${inviteToken}`,
      },
      { status: 201 }
    );
  });
}
