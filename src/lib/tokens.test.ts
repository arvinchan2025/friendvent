import { describe, expect, it } from "vitest";
import {
  randomBytes,
  randomId,
  randomPublicId,
  randomToken,
  sha256Hex,
  timingSafeEqualHex,
  toBase64Url,
} from "./tokens";

describe("tokens", () => {
  it("produces URL-safe base64 without padding", () => {
    const value = toBase64Url(randomBytes(32));
    expect(value).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(value).toHaveLength(43);
  });

  it("produces the expected public id length", () => {
    expect(randomPublicId()).toHaveLength(22);
    expect(randomPublicId()).not.toEqual(randomPublicId());
  });

  it("produces a UUID-shaped id", () => {
    expect(randomId()).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
    );
  });

  it("generates distinct 256-bit tokens", () => {
    const tokens = new Set(Array.from({ length: 20 }, () => randomToken()));
    expect(tokens.size).toBe(20);
  });

  it("hashes with SHA-256 hex", async () => {
    expect(await sha256Hex("")).toBe(
      "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
    );
    expect(await sha256Hex("abc")).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
    );
  });

  it("compares equal-length hashes without early exit", () => {
    expect(timingSafeEqualHex("aabb", "aabb")).toBe(true);
    expect(timingSafeEqualHex("aabb", "aabc")).toBe(false);
    expect(timingSafeEqualHex("aabb", "aabbcc")).toBe(false);
  });
});
