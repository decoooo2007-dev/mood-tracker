import { describe, it, expect } from "vitest";
import {
  SCENIC_DEFAULT_LERP_FACTOR,
  SCENIC_DEFAULT_MAX_STEP_PER_RAF,
  SCENIC_PIXELS_PER_FRAME,
  SCENIC_SCENES,
  SCENIC_SNAP_THRESHOLD,
  computeScenicTargetFrame,
  computeScenicTargetFrameFromScroll,
  getScenicFramePath,
  getScenicSceneByPaletteId,
  stepScenicFrame,
} from "@/lib/scenic-scenes";
import { PALETTES } from "@/lib/theme";

describe("Scenic Courtyard Registry & Calm Physical Pixel Pacing (v5)", () => {
  it("resolves configs for all 5 scenic palettes (10, 12, 13, 9, 11) and returns null for classic palettes", () => {
    const mashrabiya = getScenicSceneByPaletteId(10);
    const nile = getScenicSceneByPaletteId(12);
    const olive = getScenicSceneByPaletteId(13);
    const terrace = getScenicSceneByPaletteId(9);
    const arches = getScenicSceneByPaletteId(11);

    expect(mashrabiya?.id).toBe("mashrabiya-arcade");
    expect(mashrabiya?.posterUrl).toBe(
      "/media/mashrabiya_arcade/poster_20_mashrabiya_arcade.jpg"
    );
    expect(mashrabiya?.showSkyHalo).toBe(false);
    expect(mashrabiya?.pingPong).toBe(false);
    expect(mashrabiya?.seamlessLoop).toBe(false);

    expect(nile?.id).toBe("nile-canal");
    expect(nile?.posterUrl).toBe("/media/nile_canal/poster_21_nile_canal.jpg");
    expect(nile?.showSkyHalo).toBe(false);
    expect(nile?.pingPong).toBe(false);
    expect(nile?.seamlessLoop).toBe(true);

    expect(olive?.id).toBe("olive-terrace");
    expect(olive?.posterUrl).toBe("/media/olive_terrace/poster_22_olive_terrace.jpg");
    expect(olive?.showSkyHalo).toBe(false);
    expect(olive?.pingPong).toBe(false);
    expect(olive?.seamlessLoop).toBe(true);

    expect(terrace?.id).toBe("sunlit-terrace");
    expect(terrace?.posterUrl).toBe("/media/terrace/poster_18_terrace.jpg");
    expect(terrace?.showSkyHalo).toBe(true);
    expect(terrace?.pingPong).toBe(false);
    expect(terrace?.seamlessLoop).toBe(false);

    expect(arches?.id).toBe("triple-arches");
    expect(arches?.posterUrl).toBe(
      "/media/triple_arches/poster_19_triple_arches.jpg"
    );
    expect(arches?.showSkyHalo).toBe(false);
    expect(arches?.pingPong).toBe(false);
    expect(arches?.seamlessLoop).toBe(false);

    expect(getScenicSceneByPaletteId(4)).toBeNull();
    expect(getScenicSceneByPaletteId(999)).toBeNull();
    expect(Object.keys(SCENIC_SCENES).map(Number).sort((a, b) => a - b)).toEqual([
      9, 10, 11, 12, 13,
    ]);
    expect(PALETTES).toHaveLength(13);
    expect(PALETTES.slice(0, 5).map((p) => p.id)).toEqual([10, 12, 13, 9, 11]);
  });

  it("formats 1-indexed 3-digit padded WebP paths and clamps out-of-range indices", () => {
    expect(getScenicFramePath("/media/nile_canal", 240, 0)).toBe(
      "/media/nile_canal/frame_001.webp"
    );
    expect(getScenicFramePath("/media/olive_terrace", 240, 119)).toBe(
      "/media/olive_terrace/frame_120.webp"
    );
    expect(getScenicFramePath("/media/triple_arches", 240, 239)).toBe(
      "/media/triple_arches/frame_240.webp"
    );
    expect(getScenicFramePath("/media/triple_arches", 240, -15)).toBe(
      "/media/triple_arches/frame_001.webp"
    );
    expect(getScenicFramePath("/media/triple_arches", 240, 999)).toBe(
      "/media/triple_arches/frame_240.webp"
    );
  });

  it("computes calm physical pixel-per-frame scroll pacing (never flies on short pages)", () => {
    expect(SCENIC_PIXELS_PER_FRAME).toBe(16);
    expect(SCENIC_DEFAULT_LERP_FACTOR).toBe(0.07);
    expect(SCENIC_DEFAULT_MAX_STEP_PER_RAF).toBe(0.75);
    expect(SCENIC_SNAP_THRESHOLD).toBe(0.04);

    // Unscrollable page stays at frame 0
    expect(computeScenicTargetFrameFromScroll(0, 0, 240)).toBe(0);
    expect(computeScenicTargetFrameFromScroll(200, 0, 240)).toBe(0);

    // Short page (maxScroll = 400px): minSpanPx = 239 * 16 = 3824px -> 16px/frame
    expect(computeScenicTargetFrameFromScroll(400, 400, 240)).toBeCloseTo(25, 6);

    // Tall page (maxScroll = 3000px): effectiveSpanPx = max(6000, 3824) = 6000px -> true 0.5x speed
    expect(computeScenicTargetFrameFromScroll(3000, 3000, 240)).toBeCloseTo(119.5, 6);

    // Seamless loop wraps smoothly past effectiveSpanPx
    expect(
      computeScenicTargetFrameFromScroll(3824, 400, 240, { seamlessLoop: true })
    ).toBeCloseTo(0, 6);
    expect(
      computeScenicTargetFrameFromScroll(3824 + 160, 400, 240, { seamlessLoop: true })
    ).toBeCloseTo(10, 6);
  });

  it("keeps legacy computeScenicTargetFrame and applies calm lerp clamping", () => {
    expect(computeScenicTargetFrame(0.5, 240, true)).toBeCloseTo(239, 6);
    expect(computeScenicTargetFrame(0.5, 240, false)).toBeCloseTo(119.5, 6);

    // Velocity clamp <= 0.75 on large jumps
    expect(
      stepScenicFrame(
        0,
        239,
        SCENIC_DEFAULT_LERP_FACTOR,
        SCENIC_DEFAULT_MAX_STEP_PER_RAF,
        SCENIC_SNAP_THRESHOLD
      )
    ).toBeCloseTo(0.75, 6);
    expect(
      stepScenicFrame(
        10,
        10.03,
        SCENIC_DEFAULT_LERP_FACTOR,
        SCENIC_DEFAULT_MAX_STEP_PER_RAF,
        SCENIC_SNAP_THRESHOLD
      )
    ).toBe(10.03);
  });
});
