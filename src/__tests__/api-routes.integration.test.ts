import { createHash } from "crypto";
import { describe, it, expect, beforeEach, vi } from "vitest";

vi.mock("server-only", () => ({}));

const mocks = vi.hoisted(() => ({
  resendSend: vi.fn(),
  checkRateLimit: vi.fn(),
  validateSessionTokenVersion: vi.fn(),
  syncUserLeaderboardProfile: vi.fn(),
  computeUserLeaderboardMetrics: vi.fn(),
  supabaseFrom: vi.fn(),
}));

vi.mock("resend", () => ({
  Resend: class MockResend {
    emails = {
      send: mocks.resendSend,
    };
  },
}));

vi.mock("@/lib/rate-limit", () => ({
  checkRateLimit: mocks.checkRateLimit,
  getClientIp: () => "127.0.0.1",
}));

vi.mock("@/lib/server-auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/server-auth")>();
  return {
    ...actual,
    validateSessionTokenVersion: mocks.validateSessionTokenVersion,
  };
});

vi.mock("@/lib/server-supabase", () => ({
  supabaseAdmin: {
    from: mocks.supabaseFrom,
  },
}));

vi.mock("@/lib/server-leaderboard", async (importOriginal) => {
  const actual = await importOriginal<
    typeof import("@/lib/server-leaderboard")
  >();
  return {
    ...actual,
    syncUserLeaderboardProfile: mocks.syncUserLeaderboardProfile,
    computeUserLeaderboardMetrics: mocks.computeUserLeaderboardMetrics,
  };
});

import { POST as postFeedback } from "@/app/api/feedback/route";
import { POST as postEntriesImport } from "@/app/api/entries/import/route";
import { POST as postEntries } from "@/app/api/entries/route";
import { GET as getSettings } from "@/app/api/settings/route";
import { GET as getLeaderboard } from "@/app/api/leaderboard/route";

const TEST_USER_ID = "user-integration-001";

describe("API Route Integration Tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.RESEND_API_KEY = "re_test_key";
    mocks.checkRateLimit.mockResolvedValue({ allowed: true });
    mocks.validateSessionTokenVersion.mockResolvedValue({
      session: { userId: TEST_USER_ID, username: "testuser", tv: 1 },
    });
    mocks.syncUserLeaderboardProfile.mockResolvedValue({ synced: false });
    mocks.computeUserLeaderboardMetrics.mockResolvedValue({
      consistencyEntries: 5,
      activeDays: 4,
      currentStreak: 2,
      baselineWellness: 55,
      recentWellness: 70,
      improvementDelta: 15,
      qualifiedForGrowth: true,
    });
  });

  describe("POST /api/feedback", () => {
    it("returns fake 200 { success: true, id: null } and skips Resend when honeypot is populated", async () => {
      const req = new Request("https://moodflow.app/api/feedback", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          rating: 5,
          category: "general",
          message: "Great app, definitely not a spam bot submission!",
          website: "https://spam.example",
        }),
      });

      const res = await postFeedback(req);
      const body = await res.json();

      expect(res.status).toBe(200);
      expect(body).toEqual({
        success: true,
        id: null,
        message: "Feedback submitted successfully",
      });
      expect(mocks.resendSend).not.toHaveBeenCalled();
    });

    it("returns 400 for invalid payload", async () => {
      const req = new Request("https://moodflow.app/api/feedback", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          rating: 9,
          category: "invalid-category",
          message: "short",
        }),
      });

      const res = await postFeedback(req);
      const body = await res.json();

      expect(res.status).toBe(400);
      expect(body.code).toBe("VALIDATION_ERROR");
      expect(mocks.resendSend).not.toHaveBeenCalled();
    });
  });

  describe("POST /api/entries/import", () => {
    it("returns 413 PAYLOAD_TOO_LARGE when more than 2000 entries are submitted", async () => {
      const oversizedEntries = Array.from({ length: 2001 }, (_, i) => ({
        mood: "Happy",
        intensity: 60,
        text: `entry-${i}`,
      }));

      const req = new Request("https://moodflow.app/api/entries/import", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ entries: oversizedEntries }),
      });

      const res = await postEntriesImport(req);
      const body = await res.json();

      expect(res.status).toBe(413);
      expect(body.code).toBe("PAYLOAD_TOO_LARGE");
      expect(mocks.supabaseFrom).not.toHaveBeenCalled();
    });

    it("strips sentiment_keywords and computes deterministic SHA-256 client_entry_id", async () => {
      let capturedRows: Record<string, unknown>[] | null = null;
      const selectMock = vi.fn().mockResolvedValue({
        data: [{ id: "db-entry-1" }],
        error: null,
      });
      const upsertMock = vi.fn((rows: Record<string, unknown>[]) => {
        capturedRows = rows;
        return { select: selectMock };
      });

      mocks.supabaseFrom.mockReturnValue({
        upsert: upsertMock,
      });

      const item = {
        mood: "happy",
        intensity: 74.6,
        text: "Sunny walk in the park",
        tags: ["nature"],
        date: "2026-05-01",
        time: "09:15 AM",
        sentiment_score: 0.7,
        sentiment_keywords: ["sunny", "walk", "secret"],
      };

      const expectedHash = createHash("sha256")
        .update(
          `${TEST_USER_ID}|2026-05-01|09:15 AM|Happy|75|Sunny walk in the park`,
          "utf8"
        )
        .digest("hex");

      const req = new Request("https://moodflow.app/api/entries/import", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ entries: [item] }),
      });

      const res = await postEntriesImport(req);
      const body = await res.json();

      expect(res.status).toBe(200);
      expect(body).toEqual({
        success: true,
        importedCount: 1,
        skippedCount: 0,
      });
      expect(upsertMock).toHaveBeenCalledTimes(1);
      expect(capturedRows).toHaveLength(1);
      expect(capturedRows![0].sentiment_keywords).toEqual([]);
      expect(capturedRows![0].client_entry_id).toBe(expectedHash);
      expect(capturedRows![0].mood).toBe("Happy");
      expect(capturedRows![0].intensity).toBe(75);
    });
    it("accepts raw array format, rejects out-of-range sentiment_score, and chunks upserts in 200-row batches", async () => {
      const badReq = new Request("https://moodflow.app/api/entries/import", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify([
          { mood: "Happy", intensity: 50, sentiment_score: 2.5 },
        ]),
      });
      const badRes = await postEntriesImport(badReq);
      expect(badRes.status).toBe(400);

      const upsertSizes: number[] = [];
      mocks.supabaseFrom.mockReturnValue({
        upsert: vi.fn((rows: Record<string, unknown>[]) => {
          upsertSizes.push(rows.length);
          return {
            select: vi.fn().mockResolvedValue({
              data: rows.map((_, idx) => ({ id: `id-${idx}` })),
              error: null,
            }),
          };
        }),
      });

      const batch = Array.from({ length: 450 }, (_, i) => ({
        mood: "Calm",
        intensity: 50,
        text: `entry-${i}`,
        date: "2026-05-01",
      }));

      const okReq = new Request("https://moodflow.app/api/entries/import", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(batch),
      });
      const okRes = await postEntriesImport(okReq);
      const okBody = await okRes.json();

      expect(okRes.status).toBe(200);
      expect(okBody.importedCount).toBe(450);
      expect(upsertSizes).toEqual([200, 200, 50]);
    });

    it("returns 200 with existing entry on duplicate client_entry_id without overwriting newer PATCH", async () => {
      const existingRow = {
        id: "existing-uuid",
        user_id: TEST_USER_ID,
        date: "2026-05-01",
        time: "10:00 AM",
        mood: "Calm",
        intensity: 65,
        text: "Updated later via PATCH",
        tags: [],
        sentiment_score: 0.2,
        sentiment_keywords: [],
        created_at: "2026-05-01T10:00:00.000Z",
        updated_at: "2026-05-01T11:00:00.000Z",
      };

      const upsertMock = vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
        }),
      });
      const selectMock = vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            maybeSingle: vi.fn().mockResolvedValue({ data: existingRow, error: null }),
          }),
        }),
      });

      mocks.supabaseFrom.mockReturnValue({
        upsert: upsertMock,
        select: selectMock,
      });

      const req = new Request("https://moodflow.app/api/entries", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          client_entry_id: "client-retry-uuid-1234",
          mood: "happy",
          intensity: 80,
          text: "Old stale retry text",
          date: "2026-05-01",
          time: "10:00 AM",
        }),
      });

      const res = await postEntries(req);
      const body = await res.json();

      expect(res.status).toBe(200);
      expect(body.data.id).toBe("existing-uuid");
      expect(body.data.text).toBe("Updated later via PATCH");
      expect(upsertMock).toHaveBeenCalledWith(
        expect.objectContaining({ client_entry_id: "client-retry-uuid-1234" }),
        { onConflict: "user_id,client_entry_id", ignoreDuplicates: true }
      );
      expect(mocks.syncUserLeaderboardProfile).not.toHaveBeenCalled();
    });
  });

  describe("GET /api/settings", () => {
    it("defaults unset theme to light", async () => {
      mocks.supabaseFrom.mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
          }),
        }),
      });

      const req = new Request("https://moodflow.app/api/settings", {
        method: "GET",
      });
      const res = await getSettings(req);
      const body = await res.json();

      expect(res.status).toBe(200);
      expect(body.theme).toBe("light");
    });
  });

  describe("POST /api/entries", () => {
    it("rejects out-of-range sentiment_score with 400 VALIDATION_ERROR", async () => {
      const tooHighReq = new Request("https://moodflow.app/api/entries", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          mood: "Happy",
          intensity: 80,
          text: "Amazing day",
          sentiment_score: 1.5,
        }),
      });
      const resHigh = await postEntries(tooHighReq);
      expect(resHigh.status).toBe(400);
      expect((await resHigh.json()).code).toBe("VALIDATION_ERROR");

      const tooLowReq = new Request("https://moodflow.app/api/entries", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          mood: "Sad",
          intensity: 40,
          text: "Tough day",
          sentiment: { score: -1.2 },
        }),
      });
      const resLow = await postEntries(tooLowReq);
      expect(resLow.status).toBe(400);
      expect((await resLow.json()).code).toBe("VALIDATION_ERROR");

      expect(mocks.supabaseFrom).not.toHaveBeenCalled();
    });

    it("forces sentiment_keywords to [] in DB payload even when caller sends keywords", async () => {
      let insertedPayload: Record<string, unknown> | null = null;
      const singleMock = vi.fn().mockImplementation(async () => ({
        data: {
          id: "entry-99",
          ...insertedPayload,
          created_at: "2026-05-01T10:00:00.000Z",
          updated_at: "2026-05-01T10:00:00.000Z",
        },
        error: null,
      }));
      const insertMock = vi.fn((payload: Record<string, unknown>) => {
        insertedPayload = payload;
        return {
          select: vi.fn().mockReturnValue({
            single: singleMock,
          }),
        };
      });

      mocks.supabaseFrom.mockReturnValue({
        insert: insertMock,
      });

      const req = new Request("https://moodflow.app/api/entries", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          mood: "happy",
          intensity: 82,
          text: "Feeling wonderful, joyful, and grateful today",
          date: "2026-05-01",
          time: "10:00 AM",
          sentiment_score: 0.85,
          sentiment_keywords: ["wonderful", "joyful", "secret"],
          sentiment: {
            score: 0.85,
            keywords: ["nested", "leak"],
          },
        }),
      });

      const res = await postEntries(req);
      const body = await res.json();

      expect(res.status).toBe(201);
      expect(body.success).toBe(true);
      expect(insertMock).toHaveBeenCalledTimes(1);
      expect(insertedPayload!.sentiment_keywords).toEqual([]);
      expect(insertedPayload!.sentiment_score).toBe(0.85);
      expect(body.data.sentiment_keywords).toEqual([]);
    });
  });

  describe("GET /api/leaderboard", () => {
    it("is purely read-only and performs zero .update() calls on supabaseAdmin", async () => {
      const updateSpy = vi.fn();
      const insertSpy = vi.fn();
      const upsertSpy = vi.fn();
      const deleteSpy = vi.fn();

      const buildLeaderboardChain = (rows: Record<string, unknown>[]) => ({
        eq: vi.fn().mockReturnThis(),
        gt: vi.fn().mockReturnThis(),
        order: vi.fn().mockReturnThis(),
        limit: vi.fn().mockResolvedValue({ data: rows, error: null }),
        maybeSingle: vi.fn().mockResolvedValue({
          data: { anonymous_alias: "calm_wave", is_opted_in: true },
          error: null,
        }),
      });

      mocks.supabaseFrom.mockImplementation((table: string) => {
        if (table === "leaderboard_profiles") {
          const selectMock = vi.fn((cols: string) => {
            if (cols === "anonymous_alias, is_opted_in") {
              return buildLeaderboardChain([]);
            }
            return buildLeaderboardChain([
              {
                user_id: TEST_USER_ID,
                anonymous_alias: "calm_wave",
                consistency_entries: 12,
                active_days: 9,
                current_streak: 4,
                baseline_wellness: 52,
                recent_wellness: 74,
                improvement_delta: 22,
              },
            ]);
          });
          return {
            select: selectMock,
            update: updateSpy,
            insert: insertSpy,
            upsert: upsertSpy,
            delete: deleteSpy,
          };
        }

        if (table === "users") {
          return {
            select: vi.fn().mockReturnValue({
              in: vi.fn().mockResolvedValue({
                data: [{ id: TEST_USER_ID, subscription_tier: "pro" }],
                error: null,
              }),
            }),
            update: updateSpy,
            insert: insertSpy,
            upsert: upsertSpy,
            delete: deleteSpy,
          };
        }

        return {
          select: vi.fn(),
          update: updateSpy,
          insert: insertSpy,
          upsert: upsertSpy,
          delete: deleteSpy,
        };
      });

      const req = new Request("https://moodflow.app/api/leaderboard", {
        method: "GET",
      });
      const res = await getLeaderboard(req);
      const body = await res.json();

      expect(res.status).toBe(200);
      expect(body.success).toBe(true);
      expect(body.setupRequired).toBe(false);
      expect(body.mostEntries).toHaveLength(1);
      expect(body.mostEntries[0].isCurrentUser).toBe(true);
      expect(body.mostImproved).toHaveLength(1);
      expect(updateSpy).not.toHaveBeenCalled();
      expect(insertSpy).not.toHaveBeenCalled();
      expect(upsertSpy).not.toHaveBeenCalled();
      expect(deleteSpy).not.toHaveBeenCalled();
    });
  });
});
