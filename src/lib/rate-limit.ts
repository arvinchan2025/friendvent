import { apiErrors } from "./errors";

/**
 * Workers Rate Limiting is approximate and local to each Cloudflare location.
 * It is an abuse filter; Turnstile and database constraints are the primary
 * protections for their respective operations.
 */
export async function enforceRateLimit(
  limiter: RateLimit | undefined,
  key: string
): Promise<void> {
  if (!limiter) throw apiErrors.unavailable();
  const { success } = await limiter.limit({ key });
  if (!success) throw apiErrors.rateLimited();
}

export function rateLimitKey(scope: string, value: string): string {
  return `${scope}:${value}`;
}
