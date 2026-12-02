/**
 * Sanitized operational logging.
 *
 * Allowlisted fields only. Never log message bodies, titles, display names,
 * tokens, token hashes, cookies, IPs, request bodies, or full URLs.
 */

export type LogEvent = {
  event: string;
  route?: string;
  status?: number;
  durationMs?: number;
  code?: string;
};

export function logEvent(fields: LogEvent): void {
  console.log(JSON.stringify({ level: "info", ...fields }));
}

export function logRequestError(route: string, status: number, code: string): void {
  console.error(
    JSON.stringify({
      level: "error",
      event: "request_failed",
      route,
      status,
      code,
    })
  );
}
