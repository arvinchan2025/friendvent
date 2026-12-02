/**
 * Capability-token primitives.
 *
 * Tokens are 256-bit random bearer capabilities. Only their SHA-256 hex hashes
 * are stored in D1. The hash is indexed and looked up on every request.
 */

const encoder = new TextEncoder();

export function randomBytes(length: number): Uint8Array {
  if (!Number.isInteger(length) || length < 1 || length > 65536) {
    throw new Error("invalid random byte length");
  }
  return crypto.getRandomValues(new Uint8Array(length));
}

export function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

/** 32 bytes -> 43 base64url characters. */
export function randomToken(): string {
  return toBase64Url(randomBytes(32));
}

/** 16 bytes -> 22 base64url characters. */
export function randomPublicId(): string {
  return toBase64Url(randomBytes(16));
}

export function randomId(): string {
  return crypto.randomUUID();
}

export async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(value));
  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

/**
 * Constant-time comparison for equal-length hex strings. Used only for
 * defense-in-depth when two hashes are compared in application code; normal
 * authorization is an indexed hash lookup.
 */
export function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}
