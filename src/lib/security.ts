export const CSRF_EXEMPT_PATHS = new Set(["/api/keep-alive"]);
export const BODYLESS_MUTATING_PATHS = new Set([
  "/api/auth/signout",
  "/api/auth/revoke-sessions",
]);
export const MUTATING_METHODS = new Set(["POST", "PATCH", "PUT", "DELETE"]);

export function generateCspNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Buffer.from(bytes).toString("base64");
}

export function buildCspHeader(
  nonce: string,
  isDev: boolean = process.env.NODE_ENV === "development"
): string {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data: https:",
    "media-src 'self'",
    "object-src 'none'",
    "font-src 'self' data: https://fonts.gstatic.com",
    "worker-src 'self' blob:",
    "connect-src 'self' https://*.supabase.co",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join("; ");
}

export interface CsrfCheckResult {
  allowed: boolean;
  reason?: string;
}

export function isCsrfAllowed(request: Request): CsrfCheckResult {
  const url = new URL(request.url);
  const { pathname } = url;

  if (!pathname.startsWith("/api/") || !MUTATING_METHODS.has(request.method)) {
    return { allowed: true };
  }

  if (CSRF_EXEMPT_PATHS.has(pathname)) {
    return { allowed: true };
  }

  const authHeader = request.headers.get("authorization");
  if (authHeader && authHeader.toLowerCase().startsWith("bearer ")) {
    return { allowed: true };
  }

  const forwardedHost = request.headers
    .get("x-forwarded-host")
    ?.split(",")[0]
    ?.trim();
  const hostHeader = request.headers.get("host")?.trim();
  const expectedHost = forwardedHost || hostHeader || url.host;

  const forwardedProto = request.headers
    .get("x-forwarded-proto")
    ?.split(",")[0]
    ?.trim();
  const expectedProto = forwardedProto
    ? `${forwardedProto.replace(/:$/, "")}:`
    : url.protocol;

  const origin = request.headers.get("origin")?.trim();
  if (origin) {
    try {
      const originUrl = new URL(origin);
      if (originUrl.host !== expectedHost || originUrl.protocol !== expectedProto) {
        return { allowed: false, reason: "Cross-origin request forbidden" };
      }
    } catch {
      return { allowed: false, reason: "Invalid Origin header" };
    }
  } else {
    const secFetchSite = request.headers
      .get("sec-fetch-site")
      ?.trim()
      .toLowerCase();
    if (secFetchSite !== "same-origin") {
      return { allowed: false, reason: "Cross-origin request forbidden" };
    }
  }

  const contentType = (request.headers.get("content-type") || "")
    .trim()
    .toLowerCase();
  const isBodylessAllowlisted = BODYLESS_MUTATING_PATHS.has(pathname);
  const contentLengthRaw = request.headers.get("content-length");
  const contentLength = contentLengthRaw ? Number(contentLengthRaw) : 0;
  const hasBody = Number.isFinite(contentLength) && contentLength > 0;

  if (!isBodylessAllowlisted || hasBody) {
    if (!contentType.startsWith("application/json")) {
      return { allowed: false, reason: "Invalid Content-Type header" };
    }
  }

  return { allowed: true };
}
