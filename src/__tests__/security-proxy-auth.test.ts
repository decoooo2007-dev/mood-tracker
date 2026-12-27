import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { SignJWT } from "jose";

vi.mock("server-only", () => ({}));

import {
  isCsrfAllowed,
  generateCspNonce,
  buildCspHeader,
} from "@/lib/security";
import {
  signSessionToken,
  verifySessionToken,
  extractTokenFromRequest,
} from "@/lib/jwt";
import { config as proxyConfig } from "@/proxy";
import { USERNAME_REGEX } from "@/lib/server-auth";
import {
  VaultEncryptionError,
  encryptJournalText,
  clearUserVaultKey,
} from "@/lib/crypto-vault";
import {
  buildScenicPriorityOrder,
  buildTerracePriorityOrder,
} from "@/lib/terrace-frames";

describe("isCsrfAllowed", () => {
  it("allows GET requests and non-API routes without Origin", () => {
    const getApi = new Request("https://moodflow.app/api/entries", {
      method: "GET",
    });
    expect(isCsrfAllowed(getApi)).toEqual({ allowed: true });

    const postPage = new Request("https://moodflow.app/dashboard", {
      method: "POST",
      headers: { "content-type": "text/plain", "content-length": "10" },
    });
    expect(isCsrfAllowed(postPage)).toEqual({ allowed: true });
  });

  it("explicitly exempts POST /api/keep-alive", () => {
    const req = new Request("https://moodflow.app/api/keep-alive", {
      method: "POST",
    });
    expect(isCsrfAllowed(req)).toEqual({ allowed: true });
  });

  it("allows POST with Authorization: Bearer header bypassing Origin check", () => {
    const req = new Request("https://moodflow.app/api/entries", {
      method: "POST",
      headers: {
        authorization: "Bearer test-token-123",
        origin: "https://evil.example",
      },
    });
    expect(isCsrfAllowed(req)).toEqual({ allowed: true });
  });

  it("allows same-origin POST matching Host header", () => {
    const req = new Request("https://moodflow.app/api/entries", {
      method: "POST",
      headers: {
        host: "moodflow.app",
        origin: "https://moodflow.app",
        "content-type": "application/json",
        "content-length": "25",
      },
    });
    expect(isCsrfAllowed(req)).toEqual({ allowed: true });
  });

  it("allows same-origin POST matching x-forwarded-host and x-forwarded-proto", () => {
    const req = new Request("http://127.0.0.1:3000/api/entries", {
      method: "POST",
      headers: {
        host: "127.0.0.1:3000",
        "x-forwarded-host": "app.moodflow.io, proxy.internal",
        "x-forwarded-proto": "https, http",
        origin: "https://app.moodflow.io",
        "content-type": "application/json; charset=utf-8",
        "content-length": "42",
      },
    });
    expect(isCsrfAllowed(req)).toEqual({ allowed: true });
  });

  it("blocks mismatched Origin (host or protocol)", () => {
    const wrongHost = new Request("https://moodflow.app/api/entries", {
      method: "POST",
      headers: {
        host: "moodflow.app",
        origin: "https://attacker.example",
      },
    });
    expect(isCsrfAllowed(wrongHost).allowed).toBe(false);

    const wrongProto = new Request("https://moodflow.app/api/entries", {
      method: "POST",
      headers: {
        host: "moodflow.app",
        "x-forwarded-proto": "https",
        origin: "http://moodflow.app",
      },
    });
    expect(isCsrfAllowed(wrongProto).allowed).toBe(false);
  });

  it("blocks invalid Origin header", () => {
    const req = new Request("https://moodflow.app/api/entries", {
      method: "POST",
      headers: {
        origin: "not-a-valid-url",
      },
    });
    expect(isCsrfAllowed(req)).toEqual({
      allowed: false,
      reason: "Invalid Origin header",
    });
  });

  it("handles missing Origin based on Sec-Fetch-Site", () => {
    const sameOrigin = new Request("https://moodflow.app/api/entries", {
      method: "PATCH",
      headers: {
        "sec-fetch-site": "same-origin",
        "content-type": "application/json",
      },
    });
    expect(isCsrfAllowed(sameOrigin)).toEqual({ allowed: true });

    const crossSite = new Request("https://moodflow.app/api/entries", {
      method: "DELETE",
      headers: {
        "sec-fetch-site": "cross-site",
      },
    });
    expect(isCsrfAllowed(crossSite).allowed).toBe(false);

    const absent = new Request("https://moodflow.app/api/entries", {
      method: "POST",
    });
    expect(isCsrfAllowed(absent).allowed).toBe(false);
  });

  it("enforces application/json when content-length > 0", () => {
    const validJson = new Request("https://moodflow.app/api/entries", {
      method: "POST",
      headers: {
        origin: "https://moodflow.app",
        "content-length": "12",
        "content-type": "application/json",
      },
    });
    expect(isCsrfAllowed(validJson)).toEqual({ allowed: true });

    const plainText = new Request("https://moodflow.app/api/entries", {
      method: "POST",
      headers: {
        origin: "https://moodflow.app",
        "content-length": "12",
        "content-type": "text/plain",
      },
    });
    expect(isCsrfAllowed(plainText)).toEqual({
      allowed: false,
      reason: "Invalid Content-Type header",
    });
  });

  it("allows bodyless POST on allowlisted routes without Content-Type, rejects others", () => {
    const noLengthSignout = new Request("https://moodflow.app/api/auth/signout", {
      method: "POST",
      headers: {
        origin: "https://moodflow.app",
      },
    });
    expect(isCsrfAllowed(noLengthSignout)).toEqual({ allowed: true });

    const zeroLengthRevoke = new Request("https://moodflow.app/api/auth/revoke-sessions", {
      method: "POST",
      headers: {
        origin: "https://moodflow.app",
        "content-length": "0",
      },
    });
    expect(isCsrfAllowed(zeroLengthRevoke)).toEqual({ allowed: true });

    const nonAllowlistedNoCt = new Request("https://moodflow.app/api/entries", {
      method: "POST",
      headers: {
        origin: "https://moodflow.app",
      },
    });
    expect(isCsrfAllowed(nonAllowlistedNoCt)).toEqual({
      allowed: false,
      reason: "Invalid Content-Type header",
    });
  });

  it("excludes media/ from proxy matcher and includes media-src/object-src in CSP", () => {
    expect(proxyConfig.matcher[0]).toContain("media/");
    const csp = buildCspHeader(generateCspNonce(), false);
    expect(csp).toContain("media-src 'self'");
    expect(csp).toContain("object-src 'none'");
  });

  it("never falls back to cookie when Authorization: Bearer header is supplied", () => {
    const req = new Request("https://moodflow.app/api/entries", {
      headers: {
        authorization: "Bearer bad-or-explicit-token",
        cookie: "moodflow_session=cookie-token-should-not-be-used",
      },
    });
    expect(extractTokenFromRequest(req)).toBe("bad-or-explicit-token");

    const emptyBearer = new Request("https://moodflow.app/api/entries", {
      headers: {
        authorization: "Bearer   ",
        cookie: "moodflow_session=cookie-token-should-not-be-used",
      },
    });
    expect(extractTokenFromRequest(emptyBearer)).toBeNull();
  });
});

describe("generateCspNonce & buildCspHeader", () => {
  it("generates unique 16-byte base64 nonces", () => {
    const n1 = generateCspNonce();
    const n2 = generateCspNonce();

    expect(n1).not.toBe(n2);
    expect(Buffer.from(n1, "base64").byteLength).toBe(16);
    expect(Buffer.from(n2, "base64").byteLength).toBe(16);
  });

  it("builds strict CSP header with nonce, strict-dynamic, and no unsafe-inline in script-src", () => {
    const nonce = generateCspNonce();
    const prodCsp = buildCspHeader(nonce, false);
    const devCsp = buildCspHeader(nonce, true);

    const getDirective = (header: string, name: string) =>
      header
        .split(";")
        .map((part) => part.trim())
        .find((part) => part.startsWith(`${name} `));

    const prodScriptSrc = getDirective(prodCsp, "script-src");
    expect(prodScriptSrc).toContain(`'nonce-${nonce}'`);
    expect(prodScriptSrc).toContain("'strict-dynamic'");
    expect(prodScriptSrc).not.toContain("'unsafe-inline'");
    expect(prodScriptSrc).not.toContain("'unsafe-eval'");

    const devScriptSrc = getDirective(devCsp, "script-src");
    expect(devScriptSrc).toContain(`'nonce-${nonce}'`);
    expect(devScriptSrc).toContain("'strict-dynamic'");
    expect(devScriptSrc).toContain("'unsafe-eval'");
    expect(devScriptSrc).not.toContain("'unsafe-inline'");

    expect(prodCsp).toContain("frame-ancestors 'none'");
    expect(prodCsp).toContain("base-uri 'self'");
    expect(prodCsp).toContain("form-action 'self'");
  });
});

describe("JWT signing & verification (src/lib/jwt.ts)", () => {
  const originalSecret = process.env.JWT_SECRET;
  const TEST_SECRET = "unit-test-super-secret-jwt-key-32bytes!";

  beforeEach(() => {
    process.env.JWT_SECRET = TEST_SECRET;
  });

  afterEach(() => {
    if (originalSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = originalSecret;
    }
  });

  it("throws when JWT_SECRET is unset or empty", async () => {
    delete process.env.JWT_SECRET;
    await expect(
      signSessionToken({ userId: "u1", username: "alice" })
    ).rejects.toThrow(/JWT_SECRET/);

    process.env.JWT_SECRET = "   ";
    await expect(
      signSessionToken({ userId: "u1", username: "alice" })
    ).rejects.toThrow(/JWT_SECRET/);
  });

  it("signs and verifies HS256 token with explicit tv claim", async () => {
    const token = await signSessionToken({
      userId: "user-123",
      username: "mooduser",
      tv: 4,
    });
    const decoded = await verifySessionToken(token);
    expect(decoded).toEqual({
      userId: "user-123",
      username: "mooduser",
      tv: 4,
    });
  });

  it("defaults missing tv claim to 1", async () => {
    const signedWithoutTv = await signSessionToken({
      userId: "user-456",
      username: "defaulttv",
    });
    expect(await verifySessionToken(signedWithoutTv)).toEqual({
      userId: "user-456",
      username: "defaulttv",
      tv: 1,
    });

    const rawNoTvToken = await new SignJWT({
      userId: "user-789",
      username: "legacytoken",
    })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject("user-789")
      .setIssuedAt()
      .setExpirationTime("1h")
      .sign(new TextEncoder().encode(TEST_SECRET));

    expect(await verifySessionToken(rawNoTvToken)).toEqual({
      userId: "user-789",
      username: "legacytoken",
      tv: 1,
    });
  });

  it("rejects invalid, empty, wrong-secret, or tampered tokens", async () => {
    expect(await verifySessionToken("")).toBeNull();
    expect(await verifySessionToken("not.a.jwt")).toBeNull();

    const token = await signSessionToken({
      userId: "user-123",
      username: "mooduser",
      tv: 2,
    });
    const parts = token.split(".");
    const tamperedSig =
      parts[2].slice(0, -1) + (parts[2].endsWith("a") ? "b" : "a");
    expect(
      await verifySessionToken(`${parts[0]}.${parts[1]}.${tamperedSig}`)
    ).toBeNull();

    const wrongKeyToken = await new SignJWT({
      userId: "user-123",
      username: "mooduser",
      tv: 2,
    })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuedAt()
      .setExpirationTime("1h")
      .sign(new TextEncoder().encode("different-secret-key-for-negative-test"));
    expect(await verifySessionToken(wrongKeyToken)).toBeNull();
  });
});

describe("USERNAME_REGEX (src/lib/server-auth.ts)", () => {
  it("accepts valid ASCII, underscore, digit, and Arabic usernames (3-20 chars)", () => {
    expect(USERNAME_REGEX.test("abc")).toBe(true);
    expect(USERNAME_REGEX.test("mood_user_2026")).toBe(true);
    expect(USERNAME_REGEX.test("A".repeat(20))).toBe(true);
    expect(USERNAME_REGEX.test("أحمد_١٢")).toBe(true);
    expect(USERNAME_REGEX.test("سارة")).toBe(true);
  });

  it("rejects invalid lengths, spaces, and disallowed symbols", () => {
    expect(USERNAME_REGEX.test("")).toBe(false);
    expect(USERNAME_REGEX.test("ab")).toBe(false);
    expect(USERNAME_REGEX.test("a".repeat(21))).toBe(false);
    expect(USERNAME_REGEX.test("user name")).toBe(false);
    expect(USERNAME_REGEX.test("user-name")).toBe(false);
    expect(USERNAME_REGEX.test("user.name")).toBe(false);
    expect(USERNAME_REGEX.test("user@mail")).toBe(false);
    expect(USERNAME_REGEX.test("user!")).toBe(false);
  });
});

describe("VaultEncryptionError / encryptJournalText fail-closed behavior", () => {
  afterEach(() => {
    clearUserVaultKey();
    vi.restoreAllMocks();
  });

  it("throws VaultEncryptionError when WebCrypto subtle is unavailable", async () => {
    const originalDescriptor = Object.getOwnPropertyDescriptor(
      globalThis.crypto,
      "subtle"
    );
    Object.defineProperty(globalThis.crypto, "subtle", {
      value: undefined,
      configurable: true,
    });

    try {
      await expect(
        encryptJournalText("private reflection", "user-crypto-test")
      ).rejects.toBeInstanceOf(VaultEncryptionError);
    } finally {
      if (originalDescriptor) {
        Object.defineProperty(globalThis.crypto, "subtle", originalDescriptor);
      } else {
        delete (globalThis.crypto as unknown as { subtle?: SubtleCrypto }).subtle;
      }
    }
  });

  it("throws VaultEncryptionError when subtle.encrypt fails", async () => {
    vi.spyOn(globalThis.crypto.subtle, "encrypt").mockRejectedValueOnce(
      new Error("simulated WebCrypto failure")
    );

    await expect(
      encryptJournalText("private reflection", "user-encrypt-fail")
    ).rejects.toBeInstanceOf(VaultEncryptionError);
  });

  it("throws VaultEncryptionError when key derivation returns null", async () => {
    vi.spyOn(globalThis.crypto.subtle, "deriveKey").mockResolvedValueOnce(
      null as unknown as CryptoKey
    );

    await expect(
      encryptJournalText("private reflection", "user-derive-null")
    ).rejects.toBeInstanceOf(VaultEncryptionError);
  });
});

describe("buildScenicPriorityOrder (src/lib/terrace-frames.ts)", () => {
  it("returns 121 deduplicated indices covering 0 and 239 with no odd indices except 239", () => {
    const order = buildScenicPriorityOrder(240, 2);

    expect(order).toHaveLength(121);
    expect(new Set(order).size).toBe(121);
    expect(order).toContain(0);
    expect(order).toContain(239);

    const unexpectedOdds = order.filter((idx) => idx % 2 === 1 && idx !== 239);
    expect(unexpectedOdds).toEqual([]);
  });

  it("matches buildTerracePriorityOrder(240) exactly when step is 1", () => {
    const scenic = buildScenicPriorityOrder(240, 1);
    const terrace = buildTerracePriorityOrder(240);

    expect(scenic).toHaveLength(240);
    expect(scenic).toEqual(terrace);
  });
});
