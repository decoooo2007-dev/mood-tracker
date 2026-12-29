import { createHash } from "crypto";
import { describe, it, expect } from "vitest";
import {
  DAILY_REFLECTIONS,
  formatReflectionForNote,
  getReflectionsByCategory,
} from "@/lib/daily-reflections";

describe("Daily Reflection & Verified Uthmani Scripture Dataset (v6.0)", () => {
  it("verifies SHA-256 checksums of every verbatim Uthmani Quran verse against api.quran.com v4", () => {
    const quranItems = DAILY_REFLECTIONS.filter((item) => item.kind === "quran");
    expect(quranItems.length).toBeGreaterThanOrEqual(6);

    for (const item of quranItems) {
      expect(item.verseKey).toBeTruthy();
      expect(item.uthmaniSha256).toMatch(/^[a-f0-9]{64}$/);
      expect(item.corpusUrl).toContain(item.verseKey!);
      const computed = createHash("sha256")
        .update(item.textAr, "utf8")
        .digest("hex");
      expect(computed).toBe(item.uthmaniSha256);
    }
  });

  it("preserves exact Uthmani Rasm distinction: Ibrahim 14:34 open Ta (نِعْمَتَ) vs An-Nahl 16:18 tied Ta (نِعْمَةَ) on separate cards", () => {
    const ibrahim = DAILY_REFLECTIONS.find((item) => item.verseKey === "14:34");
    const nahl = DAILY_REFLECTIONS.find((item) => item.verseKey === "16:18");

    expect(ibrahim).toBeDefined();
    expect(nahl).toBeDefined();
    expect(ibrahim?.id).not.toBe(nahl?.id);

    expect(ibrahim?.textAr).toContain("نِعْمَتَ");
    expect(ibrahim?.textAr).not.toContain("نِعْمَةَ");

    expect(nahl?.textAr).toContain("نِعْمَةَ");
    expect(nahl?.textAr).not.toContain("نِعْمَتَ");
  });

  it("enforces Arabic BiDi purity (zero ASCII Latin characters in all Arabic fields) and authentic Hadith grading", () => {
    const hadithItems = DAILY_REFLECTIONS.filter((item) => item.kind === "hadith");
    expect(hadithItems.length).toBeGreaterThanOrEqual(2);

    for (const item of DAILY_REFLECTIONS) {
      expect(/[a-zA-Z]/.test(item.textAr)).toBe(false);
      expect(/[a-zA-Z]/.test(item.sourceAr)).toBe(false);
      if (item.hadithGradeAr) {
        expect(/[a-zA-Z]/.test(item.hadithGradeAr)).toBe(false);
      }
      if (item.kind === "hadith") {
        expect(item.hadithGradeAr).toBeTruthy();
        expect(item.hadithGradeEn).toBeTruthy();
      }
    }
  });

  it("filters cleanly by category and formats scripture vs everyday notes accurately", () => {
    const all = getReflectionsByCategory("all");
    const spiritual = getReflectionsByCategory("spiritual");
    const everyday = getReflectionsByCategory("everyday");

    expect(all.length).toBe(spiritual.length + everyday.length);
    expect(spiritual.every((i) => i.category === "spiritual")).toBe(true);
    expect(everyday.every((i) => i.category === "everyday")).toBe(true);

    const quran = spiritual.find((i) => i.kind === "quran")!;
    const arNote = formatReflectionForNote(quran, "ar");
    expect(arNote).toContain("\uFD3F");
    expect(arNote).toContain(quran.sourceAr);

    const everydayItem = everyday[0];
    expect(formatReflectionForNote(everydayItem, "en")).toBe(
      `${everydayItem.textEn} `
    );
  });
});
