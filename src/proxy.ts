import { NextResponse, type NextRequest } from "next/server";
import { getSessionFromRequest } from "@/lib/jwt";
import {
  buildCspHeader,
  generateCspNonce,
  isCsrfAllowed,
  MUTATING_METHODS,
} from "@/lib/security";

const PUBLIC_PATHS = new Set([
  "/login",
  "/privacy",
  "/terms",
  "/offline",
  "/feedback",
  "/manifest.json",
  "/sw.js",
  "/favicon.ico",
]);

const PUBLIC_AUTH_API_PATHS = new Set([
  "/api/auth/signin",
  "/api/auth/signup",
  "/api/auth/signout",
  "/api/auth/session",
]);

const PROTECTED_PAGE_PREFIXES = ["/history", "/board", "/settings"];
const PROTECTED_API_PREFIXES = [
  "/api/entries",
  "/api/settings",
  "/api/ai",
  "/api/leaderboard",
  "/api/auth/revoke-sessions",
  "/api/auth/account",
];

function withCsp(response: NextResponse, csp: string): NextResponse {
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const nonce = generateCspNonce();
  const csp = buildCspHeader(nonce);

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);

  const nextWithNonce = () =>
    withCsp(
      NextResponse.next({
        request: { headers: requestHeaders },
      }),
      csp
    );

  // Exact CSRF Guard for mutating API requests
  if (pathname.startsWith("/api/") && MUTATING_METHODS.has(request.method)) {
    const csrf = isCsrfAllowed(request);
    if (!csrf.allowed) {
      return withCsp(
        NextResponse.json(
          {
            error: csrf.reason || "Cross-origin request forbidden",
            code: "CSRF_REJECTED",
          },
          { status: 403, headers: { "Cache-Control": "no-store" } }
        ),
        csp
      );
    }
  }

  const isProtectedPage =
    pathname === "/" ||
    PROTECTED_PAGE_PREFIXES.some(
      (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
    );

  const isProtectedApi = PROTECTED_API_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );

  // Allow Next.js internals, static assets, public auth routes, keep-alive, and feedback
  if (
    pathname.startsWith("/_next/") ||
    pathname.startsWith("/icons/") ||
    pathname.startsWith("/apple-icon") ||
    pathname.startsWith("/api/keep-alive") ||
    PUBLIC_AUTH_API_PATHS.has(pathname) ||
    pathname.startsWith("/api/feedback") ||
    (!isProtectedPage &&
      !pathname.startsWith("/api/") &&
      /\.(?:svg|png|jpg|jpeg|gif|webp|ico|json|js|css|txt|woff2?)$/i.test(pathname))
  ) {
    return nextWithNonce();
  }

  const session = await getSessionFromRequest(request);

  if (pathname === "/login") {
    if (session) {
      return withCsp(NextResponse.redirect(new URL("/", request.url)), csp);
    }
    return nextWithNonce();
  }

  if (PUBLIC_PATHS.has(pathname)) {
    return nextWithNonce();
  }

  if (isProtectedApi && !session) {
    return withCsp(
      NextResponse.json(
        { error: "Not authenticated", code: "UNAUTHORIZED" },
        { status: 401, headers: { "Cache-Control": "no-store" } }
      ),
      csp
    );
  }

  if (isProtectedPage && !session) {
    const loginUrl = new URL("/login", request.url);
    return withCsp(NextResponse.redirect(loginUrl), csp);
  }

  return nextWithNonce();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|apple-icon|icons/|manifest.json|sw.js).*)",
  ],
};
