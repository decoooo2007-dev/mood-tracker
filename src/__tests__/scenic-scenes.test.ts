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

describe("Scenic Courtyard Registry & 3-Mode Comparison Engine (v5.1)", () => {
  it("resolves configs for all 8 scenic palettes across frames, video-scrub, and video-ambient modes", () => {
    const mashrabiya = getScenicSceneByPaletteId(10);
    const nileFrames = getScenicSceneByPaletteId(12);
    const oliveScrub = getScenicSceneByPaletteId(13);
    const nileAmbient = getScenicSceneByPaletteId(14);
    const oliveAmbient = getScenicSceneByPaletteId(15);
    const cloudArches = getScenicSceneByPaletteId(16);
    const terrace = getScenicSceneByPaletteId(9);
    const arches = getScenicSceneByPaletteId(11);

    expect(mashrabiya?.renderMode).toBe("frames");
    expect(nileFrames?.renderMode).toBe("frames");
    expect(nileFrames?.seamlessLoop).toBe(true);

    expect(oliveScrub?.renderMode).toBe("video-scrub");
    expect(oliveScrub?.videoSrc).toBe("/media/olive_terrace/scrub_g1.mp4");

    expect(nileAmbient?.renderMode).toBe("video-ambient");
    expect(nileAmbient?.videoSrc).toBe("/media/nile_canal/ambient_loop.mp4?v=oneway2");

    expect(oliveAmbient?.renderMode).toBe("video-ambient");
    expect(oliveAmbient?.videoSrc).toBe("/media/olive_terrace/ambient_loop.mp4?v=oneway2");

    expect(cloudArches?.id).toBe("cloud-arches");
    expect(cloudArches?.renderMode).toBe("video-ambient");
    expect(cloudArches?.videoSrc).toBe("/media/cloud_arches/ambient_loop.mp4?v=1");
    expect(cloudArches?.seamlessLoop).toBe(true);
    expect(cloudArches?.pingPong).toBe(false);

    expect(terrace?.renderMode).toBe("frames");
    expect(terrace?.showSkyHalo).toBe(true);
    expect(arches?.renderMode).toBe("frames");

    expect(getScenicSceneByPaletteId(4)).toBeNull();
    expect(getScenicSceneByPaletteId(999)).toBeNull();
    expect(Object.keys(SCENIC_SCENES).map(Number).sort((a, b) => a - b)).toEqual([
      9, 10, 11, 12, 13, 14, 15, 16,
    ]);
    expect(PALETTES).toHaveLength(16);
    expect(PALETTES.slice(0, 8).map((p) => p.id)).toEqual([10, 12, 13, 14, 15, 16, 9, 11]);
  });

  it("ensures every scenic Arabic badge contains zero Latin characters", () => {
    for (const scene of Object.values(SCENIC_SCENES)) {
      expect(/[a-zA-Z]/.test(scene.badgeAr)).toBe(false);
    }
  });

  it("formats 1-indexed 3-digit padded WebP paths and clamps out-of-range indices", () => {
    expect(getScenicFramePath("/media/nile_canal", 240, 0)).toBe(
      "/media/nile_canal/frame_001.webp"
    );
    expect(getScenicFramePath("/media/olive_terrace", 240, 119)).toBe(
      "/media/olive_terrace/frame_120.webp"
    );
    expect(getScenicFramePath("/media/triple_arches", 240, 999)).toBe(
      "/media/triple_arches/frame_240.webp"
    );
  });

  it("computes calm physical pixel pacing with responsive damping (no 0.75 rubber-band lag)", () => {
    expect(SCENIC_PIXELS_PER_FRAME).toBe(16);
    expect(SCENIC_DEFAULT_LERP_FACTOR).toBe(0.16);
    expect(SCENIC_DEFAULT_MAX_STEP_PER_RAF).toBe(8.0);
    expect(SCENIC_SNAP_THRESHOLD).toBe(0.02);

    // Unscrollable page stays at frame 0
    expect(computeScenicTargetFrameFromScroll(0, 0, 240)).toBe(0);
    // Short page (maxScroll = 400px): minSpanPx = 239 * 16 = 3824px -> 16px/frame
    expect(computeScenicTargetFrameFromScroll(400, 400, 240)).toBeCloseTo(25, 6);
    // Tall page (maxScroll = 3000px): effectiveSpanPx = max(6000, 3824) = 6000px
    expect(computeScenicTargetFrameFromScroll(3000, 3000, 240)).toBeCloseTo(119.5, 6);
    // Seamless loop wraps smoothly past effectiveSpanPx
    expect(
      computeScenicTargetFrameFromScroll(3824 + 160, 400, 240, { seamlessLoop: true })
    ).toBeCloseTo(10, 6);

    // Responsive clamp <= 8.0 on huge jumps (no sluggish 0.75 crawl!)
    expect(
      stepScenicFrame(
        0,
        239,
        SCENIC_DEFAULT_LERP_FACTOR,
        SCENIC_DEFAULT_MAX_STEP_PER_RAF,
        SCENIC_SNAP_THRESHOLD
      )
    ).toBeCloseTo(8.0, 6);

    // Proportional smooth tracking on normal scroll delta (diff 20 * 0.16 = 3.2)
    expect(
      stepScenicFrame(
        10,
        30,
        SCENIC_DEFAULT_LERP_FACTOR,
        SCENIC_DEFAULT_MAX_STEP_PER_RAF,
        SCENIC_SNAP_THRESHOLD
      )
    ).toBeCloseTo(13.2, 6);

    // Legacy compatibility
    expect(computeScenicTargetFrame(0.5, 240, true)).toBeCloseTo(239, 6);
    expect(computeScenicTargetFrame(0.5, 240, false)).toBeCloseTo(119.5, 6);
  });
});
