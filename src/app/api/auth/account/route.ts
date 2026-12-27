import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { z } from "zod";
import { supabaseAdmin } from "@/lib/server-supabase";
import { clearSessionCookie } from "@/lib/jwt";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  DUMMY_BCRYPT_HASH,
  SHA256_HEX_REGEX,
  validateSessionTokenVersion,
  verifyTimingSafeSha256,
} from "@/lib/server-auth";

export const dynamic = "force-dynamic";

const DeleteAccountSchema = z.object({
  password: z.string().min(1).max(128),
});

export async function DELETE(request: Request) {
  const { session, response } = await validateSessionTokenVersion(request);
  if (!session) {
    return response!;
  }

  const rate = await checkRateLimit(
    `auth:delete-account:${session.userId}`,
    5,
    15 * 60_000
  );
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many attempts. Please try again later.", code: "RATE_LIMITED" },
      { status: 429, headers: { "Cache-Control": "no-store" } }
    );
  }

  const rawBody = await request.json().catch(() => null);
  const parsed = DeleteAccountSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Password is required to delete account", code: "VALIDATION_ERROR" },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  const { data: userRow, error: lookupError } = await supabaseAdmin
    .from("users")
    .select("id, password_hash")
    .eq("id", session.userId)
    .maybeSingle();

  if (lookupError) {
    console.error("[Auth Account DELETE] Lookup error:", lookupError.message);
    return NextResponse.json(
      { error: "Server error", code: "SERVER_ERROR" },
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

  const { password } = parsed.data;
  let isPasswordValid = false;

  if (SHA256_HEX_REGEX.test(userRow.password_hash)) {
    isPasswordValid = verifyTimingSafeSha256(password, userRow.password_hash);
    if (!isPasswordValid) {
      await bcrypt.compare(password, DUMMY_BCRYPT_HASH);
    }
  } else if (userRow.password_hash.startsWith("$2")) {
    isPasswordValid = await bcrypt.compare(password, userRow.password_hash);
  } else {
    await bcrypt.compare(password, DUMMY_BCRYPT_HASH);
  }

  if (!isPasswordValid) {
    return NextResponse.json(
      { error: "Invalid password", code: "INVALID_CREDENTIALS" },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }

  const { error: deleteError } = await supabaseAdmin
    .from("users")
    .delete()
    .eq("id", session.userId);

  if (deleteError) {
    console.error("[Auth Account DELETE] Delete error:", deleteError.message);
    return NextResponse.json(
      { error: "Failed to delete account", code: "DB_ERROR" },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }

  const okRes = NextResponse.json(
    { success: true, deleted: true },
    { status: 200, headers: { "Cache-Control": "no-store" } }
  );
  return clearSessionCookie(okRes);
}
