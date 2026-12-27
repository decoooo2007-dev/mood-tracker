import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/server-supabase";
import { clearSessionCookie } from "@/lib/jwt";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  isMissingColumnError,
  validateSessionTokenVersion,
} from "@/lib/server-auth";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const { session, response } = await validateSessionTokenVersion(request);
  if (!session) {
    return response!;
  }

  const rate = await checkRateLimit(`auth:revoke:${session.userId}`, 10, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many requests", code: "RATE_LIMITED" },
      { status: 429, headers: { "Cache-Control": "no-store" } }
    );
  }

  // Try atomic RPC first (migration 002), fall back to CAS update if RPC is not yet installed
  const rpcRes = await supabaseAdmin.rpc("increment_token_version", {
    p_user_id: session.userId,
  });

  if (!rpcRes.error) {
    if (rpcRes.data === null || rpcRes.data === undefined) {
      const res = NextResponse.json(
        { error: "Not authenticated", code: "UNAUTHORIZED" },
        { status: 401, headers: { "Cache-Control": "no-store" } }
      );
      return clearSessionCookie(res);
    }
    const okRes = NextResponse.json(
      { success: true, revoked: true },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
    return clearSessionCookie(okRes);
  }

  const { data: userRow, error: lookupError } = await supabaseAdmin
    .from("users")
    .select("token_version")
    .eq("id", session.userId)
    .maybeSingle();

  if (lookupError) {
    if (isMissingColumnError(lookupError, "token_version")) {
      return NextResponse.json(
        {
          error: "Session revocation requires database migration 002",
          code: "MIGRATION_REQUIRED",
        },
        { status: 503, headers: { "Cache-Control": "no-store" } }
      );
    }
    console.error("[Auth Revoke] Lookup error:", lookupError.message);
    return NextResponse.json(
      { error: "Failed to revoke sessions", code: "SERVER_ERROR" },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }

  if (!userRow) {
    const res = NextResponse.json(
      { error: "Not authenticated", code: "UNAUTHORIZED" },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
    return clearSessionCookie(res);
  }

  const currentVersion =
    typeof userRow.token_version === "number" ? userRow.token_version : 1;

  const { error: updateError } = await supabaseAdmin
    .from("users")
    .update({
      token_version: currentVersion + 1,
      updated_at: new Date().toISOString(),
    })
    .eq("id", session.userId)
    .eq("token_version", currentVersion);

  if (updateError) {
    console.error("[Auth Revoke] Update error:", updateError.message);
    return NextResponse.json(
      { error: "Failed to revoke sessions", code: "SERVER_ERROR" },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }

  const okRes = NextResponse.json(
    { success: true, revoked: true },
    { status: 200, headers: { "Cache-Control": "no-store" } }
  );
  return clearSessionCookie(okRes);
}
