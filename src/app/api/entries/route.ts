import { NextResponse } from "next/server";
import { z } from "zod";
import { supabaseAdmin } from "@/lib/server-supabase";
import {
  isMissingColumnError,
  validateSessionTokenVersion,
} from "@/lib/server-auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { analyzeSentiment } from "@/lib/sentiment";
import { formatTime } from "@/lib/moods";
import { syncUserLeaderboardProfile } from "@/lib/server-leaderboard";
import type { MoodType } from "@/types/mood";

export const dynamic = "force-dynamic";

const VALID_MOODS: Record<string, MoodType> = {
  happy: "Happy",
  calm: "Calm",
  sad: "Sad",
  frustrated: "Frustrated",
  tired: "Tired",
};

export function normalizeMoodValue(raw: string): MoodType | null {
  return VALID_MOODS[raw.trim().toLowerCase()] ?? null;
}

export function formatEntryRow(row: Record<string, unknown>) {
  const score =
    typeof row.sentiment_score === "number"
      ? row.sentiment_score
      : Number(row.sentiment_score ?? 0) || 0;
  const keywords = Array.isArray(row.sentiment_keywords)
    ? (row.sentiment_keywords as string[])
    : [];

  return {
    id: String(row.id ?? ""),
    user_id: String(row.user_id ?? ""),
    date: String(row.date ?? ""),
    time: String(row.time ?? ""),
    mood: (row.mood as MoodType) || "Calm",
    intensity: typeof row.intensity === "number" ? row.intensity : Number(row.intensity ?? 50),
    text: typeof row.text === "string" ? row.text : "",
    tags: Array.isArray(row.tags) ? (row.tags as string[]) : [],
    sentiment_score: score,
    sentiment_keywords: keywords,
    sentiment: {
      score,
      keywords,
    },
    created_at: row.created_at ?? null,
    updated_at: row.updated_at ?? null,
  };
}

const ENTRY_SELECT_COLUMNS =
  "id, user_id, date, time, mood, intensity, text, tags, sentiment_score, sentiment_keywords, created_at, updated_at";

function clampSentimentScore(raw: unknown): number {
  const num = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(num)) return 0;
  return Math.max(-1, Math.min(1, num));
}

const CreateEntrySchema = z.object({
  mood: z.string().min(1),
  intensity: z.number().min(1).max(100).optional().default(50),
  text: z.string().max(15000).optional().default(""),
  tags: z.array(z.string().max(50)).max(20).optional().default([]),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  time: z.string().max(30).optional(),
  client_entry_id: z.string().trim().min(8).max(128).optional(),
  sentiment_score: z.number().finite().min(-1).max(1).optional(),
  sentiment_keywords: z.array(z.string().max(64)).max(10).optional(),
  sentiment: z
    .object({
      score: z.number().finite().min(-1).max(1).optional(),
      keywords: z.array(z.string().max(64)).max(10).optional(),
    })
    .optional(),
});

export async function GET(request: Request) {
  const { session, response } = await validateSessionTokenVersion(request);
  if (!session) return response!;

  const rate = await checkRateLimit(`entries:get:${session.userId}`, 120, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many requests", code: "RATE_LIMITED" },
      { status: 429, headers: { "Cache-Control": "no-store" } }
    );
  }

  const { searchParams } = new URL(request.url);
  const rawLimit = searchParams.get("limit");
  const parsedLimit = rawLimit ? Number.parseInt(rawLimit, 10) : 500;
  const limit = Number.isFinite(parsedLimit)
    ? Math.max(1, Math.min(500, parsedLimit))
    : 500;

  const { data, error } = await supabaseAdmin
    .from("mood_entries")
    .select(ENTRY_SELECT_COLUMNS)
    .eq("user_id", session.userId)
    .order("date", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) {
    console.error("[Entries API GET] Supabase error:", error.message);
    return NextResponse.json(
      { error: "Failed to load mood entries", code: "DB_ERROR" },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }

  const entries = (data ?? []).map((row) =>
    formatEntryRow(row as Record<string, unknown>)
  );

  return NextResponse.json(
    { success: true, data: entries },
    { status: 200, headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(request: Request) {
  const { session, response } = await validateSessionTokenVersion(request);
  if (!session) return response!;

  const rate = await checkRateLimit(`entries:write:${session.userId}`, 120, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many requests", code: "RATE_LIMITED" },
      { status: 429, headers: { "Cache-Control": "no-store" } }
    );
  }

  const rawBody = await request.json().catch(() => null);
  const parsed = CreateEntrySchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid mood entry payload",
        code: "VALIDATION_ERROR",
      },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  const normalizedMood = normalizeMoodValue(parsed.data.mood);
  if (!normalizedMood) {
    return NextResponse.json(
      {
        error: "Invalid mood value. Must be Happy, Calm, Sad, Frustrated, or Tired.",
        code: "INVALID_MOOD",
      },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  const now = new Date();
  const entryDate =
    parsed.data.date ||
    new Date(now.getTime() - now.getTimezoneOffset() * 60_000)
      .toISOString()
      .split("T")[0];
  const entryTime = parsed.data.time || formatTime(now);
  const entryText = parsed.data.text ?? "";
  const isCiphertext =
    entryText.startsWith("enc:v1:") || entryText.startsWith("enc:u1:");
  const computedSentiment = isCiphertext
    ? { score: 0, keywords: [] as string[] }
    : analyzeSentiment(entryText);

  const sentimentScore = clampSentimentScore(
    parsed.data.sentiment_score ??
      parsed.data.sentiment?.score ??
      computedSentiment.score
  );

  const baseInsertPayload = {
    user_id: session.userId,
    date: entryDate,
    time: entryTime,
    mood: normalizedMood,
    intensity: Math.max(1, Math.min(100, Math.round(parsed.data.intensity))),
    text: entryText,
    tags: parsed.data.tags,
    sentiment_score: sentimentScore,
    sentiment_keywords: [] as string[],
  };

  let inserted: Record<string, unknown> | null = null;
  let error: { code?: string; message?: string } | null = null;
  let wasDuplicate = false;

  if (parsed.data.client_entry_id) {
    const upsertRes = await supabaseAdmin
      .from("mood_entries")
      .upsert(
        { ...baseInsertPayload, client_entry_id: parsed.data.client_entry_id },
        { onConflict: "user_id,client_entry_id", ignoreDuplicates: true }
      )
      .select(ENTRY_SELECT_COLUMNS)
      .maybeSingle();

    if (
      upsertRes.error &&
      (isMissingColumnError(upsertRes.error, "client_entry_id") ||
        upsertRes.error.code === "42P10")
    ) {
      const fallbackRes = await supabaseAdmin
        .from("mood_entries")
        .insert(baseInsertPayload)
        .select(ENTRY_SELECT_COLUMNS)
        .single();
      inserted = (fallbackRes.data as unknown as Record<string, unknown> | null) ?? null;
      error = fallbackRes.error;
    } else if (!upsertRes.error && upsertRes.data === null) {
      // Duplicate client_entry_id ignored — look up existing row without overwriting newer PATCH edits
      wasDuplicate = true;
      const existingRes = await supabaseAdmin
        .from("mood_entries")
        .select(ENTRY_SELECT_COLUMNS)
        .eq("user_id", session.userId)
        .eq("client_entry_id", parsed.data.client_entry_id)
        .maybeSingle();
      inserted = (existingRes.data as unknown as Record<string, unknown> | null) ?? null;
      error = existingRes.error;
    } else {
      inserted = (upsertRes.data as unknown as Record<string, unknown> | null) ?? null;
      error = upsertRes.error;
    }
  } else {
    const insertRes = await supabaseAdmin
      .from("mood_entries")
      .insert(baseInsertPayload)
      .select(ENTRY_SELECT_COLUMNS)
      .single();
    inserted = (insertRes.data as unknown as Record<string, unknown> | null) ?? null;
    error = insertRes.error;
  }

  if (error || !inserted) {
    console.error("[Entries API POST] Supabase error:", error?.message);
    return NextResponse.json(
      { error: "Failed to save mood entry", code: "DB_ERROR" },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }

  if (!wasDuplicate) {
    await syncUserLeaderboardProfile(session.userId);
  }

  return NextResponse.json(
    {
      success: true,
      data: formatEntryRow(inserted as Record<string, unknown>),
    },
    { status: wasDuplicate ? 200 : 201, headers: { "Cache-Control": "no-store" } }
  );
}

export async function DELETE(request: Request) {
  const { session, response } = await validateSessionTokenVersion(request);
  if (!session) return response!;

  const rate = await checkRateLimit(`entries:delete-all:${session.userId}`, 10, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many requests", code: "RATE_LIMITED" },
      { status: 429, headers: { "Cache-Control": "no-store" } }
    );
  }

  const { error } = await supabaseAdmin
    .from("mood_entries")
    .delete()
    .eq("user_id", session.userId);

  if (error) {
    console.error("[Entries API DELETE ALL] Supabase error:", error.message);
    return NextResponse.json(
      { error: "Failed to clear mood entries", code: "DB_ERROR" },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }

  await syncUserLeaderboardProfile(session.userId);

  return NextResponse.json(
    { success: true, data: { cleared: true } },
    { status: 200, headers: { "Cache-Control": "no-store" } }
  );
}
