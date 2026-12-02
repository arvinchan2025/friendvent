import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import type { ZodType } from "zod";
import { ApiError, apiErrors } from "./errors";
import { logRequestError } from "./logger";

const BASE_HEADERS = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
};

export function json(
  body: unknown,
  init: { status?: number; headers?: HeadersInit } = {}
): NextResponse {
  const headers = new Headers(BASE_HEADERS);
  if (init.headers) {
    new Headers(init.headers).forEach((value, key) => headers.set(key, value));
  }
  return NextResponse.json(body, { status: init.status ?? 200, headers });
}

export function getClientIp(request: NextRequest): string {
  return request.headers.get("cf-connecting-ip") ?? "local";
}

export function getHostname(request: NextRequest): string {
  return new URL(request.url).hostname;
}

/**
 * Cookie-based mutations require an exact same-origin Origin header and, when
 * the browser provides it, a same-origin Fetch Metadata value.
 */
export function assertSameOrigin(request: NextRequest): void {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (!origin || !host) throw apiErrors.forbidden();

  let parsed: URL;
  try {
    parsed = new URL(origin);
  } catch {
    throw apiErrors.forbidden();
  }

  // Compare against the Host the client used, not the Worker's internal URL.
  // This keeps the check exact in production while tolerating local preview
  // hostnames (localhost vs 127.0.0.1).
  if (parsed.host !== host) throw apiErrors.forbidden();
  if (parsed.protocol !== new URL(request.url).protocol) {
    throw apiErrors.forbidden();
  }

  const secFetchSite = request.headers.get("sec-fetch-site");
  if (secFetchSite && secFetchSite !== "same-origin") {
    throw apiErrors.forbidden();
  }
}

// A 2,000-character message can be up to 8 KB in UTF-8, plus a 2 KB Turnstile
// token and JSON overhead. Keep a hard ceiling without rejecting valid input.
const MAX_JSON_BODY_BYTES = 16 * 1024;

export async function parseJson<T>(
  request: NextRequest,
  schema: ZodType<T>
): Promise<T> {
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("application/json")) {
    throw apiErrors.unsupportedMediaType();
  }

  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(contentLength) && contentLength > MAX_JSON_BODY_BYTES) {
    throw apiErrors.payloadTooLarge();
  }

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    throw apiErrors.badRequest();
  }

  const parsed = schema.safeParse(raw);
  if (!parsed.success) throw apiErrors.invalidInput();
  return parsed.data;
}

export async function runApi(
  request: NextRequest,
  route: string,
  handler: () => Promise<NextResponse>
): Promise<NextResponse> {
  try {
    return await handler();
  } catch (error) {
    if (error instanceof ApiError) {
      const headers =
        error.status === 429 ? { "Retry-After": "60" } : undefined;
      logRequestError(route, error.status, error.code);
      return json({ error: error.code }, { status: error.status, headers });
    }

    logRequestError(route, 500, "internal_error");
    return json({ error: "internal_error" }, { status: 500 });
  }
}
