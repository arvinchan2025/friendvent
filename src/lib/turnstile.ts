import type { NextRequest } from "next/server";
import { apiErrors } from "./errors";

export const TURNSTILE_ACTIONS = {
  createCalendar: "create_calendar",
  joinCalendar: "join_calendar",
  submitMessage: "submit_message",
} as const;

type TurnstileResponse = {
  success: boolean;
  hostname?: string;
  action?: string;
  "error-codes"?: string[];
};

const SITEVERIFY_URL =
  "https://challenges.cloudflare.com/turnstile/v0/siteverify";

/**
 * Cloudflare's documented "always passes" test secret. It is accepted only
 * when NEXTJS_ENV=development. In any production-like environment it fails
 * closed, even if someone accidentally deploys with the test value.
 */
const TEST_SECRET = "1x0000000000000000000000000000000AA";

export async function verifyTurnstile(input: {
  token: string;
  secret: string | undefined;
  ip: string;
  action: string;
  hostname: string;
  allowTestKeys: boolean;
}): Promise<void> {
  if (!input.secret) throw apiErrors.unavailable();
  if (!input.token) throw apiErrors.badRequest();

  const usingTestSecret = input.secret === TEST_SECRET;
  if (usingTestSecret && !input.allowTestKeys) throw apiErrors.unavailable();

  const form = new URLSearchParams({
    secret: input.secret,
    response: input.token,
  });
  if (input.ip && input.ip !== "local") {
    form.set("remoteip", input.ip);
  }

  let response: Response;
  try {
    response = await fetch(SITEVERIFY_URL, {
      method: "POST",
      body: form,
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
    });
  } catch {
    throw apiErrors.unavailable();
  }

  if (!response.ok) throw apiErrors.unavailable();

  let data: TurnstileResponse;
  try {
    data = (await response.json()) as TurnstileResponse;
  } catch {
    throw apiErrors.unavailable();
  }

  if (!data.success) throw apiErrors.forbidden();

  // Dummy test tokens do not carry action/hostname. They are only accepted in
  // development, where the test secret check above already applies.
  if (usingTestSecret) return;

  if (data.action !== input.action) throw apiErrors.forbidden();
  // Turnstile returns the hostname the challenge was solved on. Reject a
  // mismatch rather than accepting a token minted for another site.
  if (!data.hostname || data.hostname !== input.hostname) {
    throw apiErrors.forbidden();
  }
}

export async function verifyRequestTurnstile(
  request: NextRequest,
  env: CloudflareEnv,
  token: string,
  action: string
): Promise<void> {
  await verifyTurnstile({
    token,
    secret: env.TURNSTILE_SECRET_KEY,
    ip: request.headers.get("cf-connecting-ip") ?? "local",
    action,
    hostname: new URL(request.url).hostname,
    allowTestKeys: env.NEXTJS_ENV === "development",
  });
}
