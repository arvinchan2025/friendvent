export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string) {
    super(code);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

export const apiErrors = {
  badRequest: () => new ApiError(400, "invalid_request"),
  invalidInput: () => new ApiError(400, "invalid_input"),
  unauthorized: () => new ApiError(401, "unauthorized"),
  forbidden: () => new ApiError(403, "forbidden"),
  notFound: () => new ApiError(404, "not_found"),
  conflict: () => new ApiError(409, "conflict"),
  payloadTooLarge: () => new ApiError(413, "payload_too_large"),
  unsupportedMediaType: () => new ApiError(415, "unsupported_media_type"),
  rateLimited: () => new ApiError(429, "rate_limited"),
  unavailable: () => new ApiError(503, "temporarily_unavailable"),
} as const;
