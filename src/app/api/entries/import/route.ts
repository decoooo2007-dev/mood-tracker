import { createHash } from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { supabaseAdmin } from "@/lib/server-supabase";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  isMissingColumnError,
  validateSessionTokenVersion,
} from "@/lib/server-auth";
import { syncUserLeaderboardProfile } from "@/lib/server-leaderboard";
import type { MoodType } from "@/types/mood";

export const dynamic = "force-dynamic";

const MAX_IMPORT_ENTRIES = 2000;

const VALID_MOODS: Record<string, MoodType> = {
  happy: "Happy",
  calm: "Calm",
  sad: "Sad",
  frustrated: "Frustrated",
  tired: "Tired",
};

function normalizeMoodValue(raw: string): MoodType | null {
  return VALID_MOODS[raw.trim().toLowerCase()] ?? null;
}

function computeDeterministicEntryId(
  userId: string,
  date: string,
  time: string,
  mood: MoodType,
  intensity: number,
  text: string
): string {
  return createHash("sha256")
    .update(`${userId}|${date}|${time}|${mood}|${intensity}|${text}`, "utf8")
    .digest("hex");
}

const ImportEntrySchema = z.object({
  mood: z.string().min(1).max(32),
  intensity: z.number().min(0).max(100).optional().default(50),
  text: z.string().max(15000).optional().default(""),
  tags: z.array(z.string().max(50)).max(20).optional().default([]),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  time: z.string().max(30).optional().default(""),
  client_entry_id: z.string().min(8).max(128).optional(),
  sentiment_score: z.number().finite().optional(),
  sentiment_keywords: z.array(z.string()).optional(),
});

const ImportPayloadSchema = z.object({
  entries: z.array(ImportEntrySchema).max(MAX_IMPORT_ENTRIES),
});

export async function POST(request: Request) {
  const { session, response } = await validateSessionTokenVersion(request);
  if (!session) {
    return response!;
  }

  const rate = await checkRateLimit(
    `entries:import:${session.userId}`,
    10,
    15 * 60_000
  );
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many import requests", code: "RATE_LIMITED" },
      { status: 429, headers: { "Cache-Control": "no-store" } }
    );
  }

  const rawBody = (await request.json().catch(() => null)) as
    | { entries?: unknown }
    | null;

  if (
    rawBody &&
    Array.isArray(rawBody.entries) &&
    rawBody.entries.length > MAX_IMPORT_ENTRIES
  ) {
    return NextResponse.json(
      {
        error: `Import batch exceeds maximum of ${MAX_IMPORT_ENTRIES} entries`,
        code: "PAYLOAD_TOO_LARGE",
      },
      { status: 413, headers: { "Cache-Control": "no-store" } }
    );
  }

  const parsed = ImportPayloadSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid import payload", code: "VALIDATION_ERROR" },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  const rawEntries = parsed.data.entries;
  if (rawEntries.length === 0) {
    return NextResponse.json(
      { success: true, importedCount: 0, skippedCount: 0 },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  }

  const today = new Date().toISOString().split("T")[0];
  const seenKeys = new Set<string>();
  let skippedCount = 0;

  interface PreparedRow {
    user_id: string;
    date: string;
    time: string;
    mood: MoodType;
    intensity: number;
    text: string;
    tags: string[];
    sentiment_score: number;
    sentiment_keywords: string[];
    client_entry_id: string;
  }

  const preparedRows: PreparedRow[] = [];

  for (const item of rawEntries) {
    const mood = normalizeMoodValue(item.mood);
    if (!mood) {
      skippedCount += 1;
      continue;
    }

    const date = item.date || today;
    const time = item.time || "";
    const intensity = Math.max(0, Math.min(100, Math.round(item.intensity)));
    const text = item.text ?? "";
    const clientEntryId =
      item.client_entry_id?.trim() ||
      computeDeterministicEntryId(
        session.userId,
        date,
        time,
        mood,
        intensity,
        text
      );

    if (seenKeys.has(clientEntryId)) {
      skippedCount += 1;
      continue;
    }
    seenKeys.add(clientEntryId);

    preparedRows.push({
      user_id: session.userId,
      date,
      time,
      mood,
      intensity,
      text,
      tags: item.tags,
      sentiment_score:
        typeof item.sentiment_score === "number" ? item.sentiment_score : 0,
      // Always strip verbatim keywords to prevent plaintext word leakage
      sentiment_keywords: [],
      client_entry_id: clientEntryId,
    });
  }

  if (preparedRows.length === 0) {
    return NextResponse.json(
      { success: true, importedCount: 0, skippedCount },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  }

  let importedCount = 0;

  const { data: upserted, error: upsertError } = await supabaseAdmin
    .from("mood_entries")
    .upsert(preparedRows, {
      onConflict: "user_id,client_entry_id",
      ignoreDuplicates: true,
    })
    .select("id");

  if (upsertError) {
    if (isMissingColumnError(upsertError, "client_entry_id")) {
      // Migration 002 not yet applied on live DB; fall back to dedupe-insert
      const { data: existingRows, error: fetchError } = await supabaseAdmin
        .from("mood_entries")
        .select("date, time, mood, intensity, text")
        .eq("user_id", session.userId);

      if (fetchError) {
        console.error("[Entries Import] Fallback lookup error:", fetchError.message);
        return NextResponse.json(
          { error: "Failed to import mood entries", code: "DB_ERROR" },
          { status: 500, headers: { "Cache-Control": "no-store" } }
        );
      }

      const existingKeys = new Set<string>(
        (existingRows ?? []).map((row) =>
          computeDeterministicEntryId(
            session.userId,
            String(row.date ?? ""),
            String(row.time ?? ""),
            (row.mood as MoodType) || "Calm",
            typeof row.intensity === "number" ? row.intensity : 50,
            typeof row.text === "string" ? row.text : ""
          )
        )
      );

      const toInsert = preparedRows
        .filter((row) => {
          const fingerprint = computeDeterministicEntryId(
            session.userId,
            row.date,
            row.time,
            row.mood,
            row.intensity,
            row.text
          );
          if (existingKeys.has(fingerprint)) {
            skippedCount += 1;
            return false;
          }
          existingKeys.add(fingerprint);
          return true;
        })
        .map((row) => ({
          user_id: row.user_id,
          date: row.date,
          time: row.time,
          mood: row.mood,
          intensity: row.intensity,
          text: row.text,
          tags: row.tags,
          sentiment_score: row.sentiment_score,
          sentiment_keywords: [],
        }));

      if (toInsert.length > 0) {
        const { data: insertedFallback, error: insertError } = await supabaseAdmin
          .from("mood_entries")
          .insert(toInsert)
          .select("id");

        if (insertError) {
          console.error("[Entries Import] Fallback insert error:", insertError.message);
          return NextResponse.json(
            { error: "Failed to import mood entries", code: "DB_ERROR" },
            { status: 500, headers: { "Cache-Control": "no-store" } }
          );
        }

        importedCount = insertedFallback?.length ?? 0;
        skippedCount += Math.max(0, toInsert.length - importedCount);
      }
    } else {
      console.error("[Entries Import] Upsert error:", upsertError.message);
      return NextResponse.json(
        { error: "Failed to import mood entries", code: "DB_ERROR" },
        { status: 500, headers: { "Cache-Control": "no-store" } }
      );
    }
  } else {
    importedCount = upserted?.length ?? 0;
    skippedCount += Math.max(0, preparedRows.length - importedCount);
  }

  await syncUserLeaderboardProfile(session.userId);

  return NextResponse.json(
    {
      success: true,
      importedCount,
      skippedCount,
    },
    { status: 200, headers: { "Cache-Control": "no-store" } }
  );
}
