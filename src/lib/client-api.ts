export class ClientApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string) {
    super(code);
    this.name = "ClientApiError";
    this.status = status;
    this.code = code;
  }
}

type ApiErrorBody = { error?: string };

export async function apiFetch<T>(
  input: string,
  init: RequestInit = {}
): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (!headers.has("Accept")) {
    headers.set("Accept", "application/json");
  }

  const response = await fetch(input, {
    ...init,
    headers,
    credentials: "same-origin",
  });

  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
    body = null;
  }

  if (!response.ok) {
    const code =
      body && typeof body === "object" && "error" in body
        ? ((body as ApiErrorBody).error ?? "request_failed")
        : "request_failed";
    throw new ClientApiError(response.status, code);
  }

  return body as T;
}

export function errorMessage(error: unknown): string {
  if (error instanceof ClientApiError) {
    switch (error.code) {
      case "rate_limited":
        return "Too many attempts. Please wait a minute and try again.";
      case "turnstile_required":
      case "forbidden":
        return "The human check did not pass. Please try again.";
      case "conflict":
        return "That day was just claimed by someone else, or the name is taken.";
      case "invalid_input":
        return "Please check the form and try again.";
      case "payload_too_large":
        return "That request is too large. Shorten it and try again.";
      case "unauthorized":
        return "This link is unavailable. Ask the host for a fresh invite.";
      case "not_found":
        return "That item no longer exists or is no longer editable.";
      case "temporarily_unavailable":
        return "A required service is temporarily unavailable. Please retry.";
      default:
        return "Something went wrong. Please try again.";
    }
  }
  return "Something went wrong. Please try again.";
}
