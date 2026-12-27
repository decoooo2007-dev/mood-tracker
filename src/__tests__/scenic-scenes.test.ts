import { describe, it, expect } from "vitest";
import {
  SCENIC_SCENES,
  computeScenicTargetFrame,
  getScenicFramePath,
  getScenicSceneByPaletteId,
  stepScenicFrame,
} from "@/lib/scenic-scenes";

describe("Scenic Courtyard Registry & Ping-Pong Cinema Pacing", () => {
  it("resolves configs for palettes 10, 9, and 11 and returns null for non-scenic palette 4", () => {
    const mashrabiya = getScenicSceneByPaletteId(10);
    const terrace = getScenicSceneByPaletteId(9);
    const arches = getScenicSceneByPaletteId(11);

    expect(mashrabiya?.id).toBe("mashrabiya-arcade");
    expect(mashrabiya?.posterUrl).toBe(
      "/media/mashrabiya_arcade/poster_20_mashrabiya_arcade.jpg"
    );
    expect(mashrabiya?.showSkyHalo).toBe(false);
    expect(mashrabiya?.pingPong).toBe(true);

    expect(terrace?.id).toBe("sunlit-terrace");
    expect(terrace?.posterUrl).toBe("/media/terrace/poster_18_terrace.jpg");
    expect(terrace?.showSkyHalo).toBe(true);
    expect(terrace?.pingPong).toBe(true);

    expect(arches?.id).toBe("triple-arches");
    expect(arches?.posterUrl).toBe(
      "/media/triple_arches/poster_19_triple_arches.jpg"
    );
    expect(arches?.showSkyHalo).toBe(false);
    expect(arches?.pingPong).toBe(true);

    expect(getScenicSceneByPaletteId(4)).toBeNull();
    expect(getScenicSceneByPaletteId(999)).toBeNull();
    expect(Object.keys(SCENIC_SCENES).map(Number).sort((a, b) => a - b)).toEqual([
      9, 10, 11,
    ]);
  });

  it("formats 1-indexed 3-digit padded WebP paths and clamps out-of-range indices", () => {
    expect(getScenicFramePath("/media/mashrabiya_arcade", 240, 0)).toBe(
      "/media/mashrabiya_arcade/frame_001.webp"
    );
    expect(getScenicFramePath("/media/mashrabiya_arcade", 240, 119)).toBe(
      "/media/mashrabiya_arcade/frame_120.webp"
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

    expect(SCENIC_SCENES[10].getFramePath(0)).toBe(
      "/media/mashrabiya_arcade/frame_001.webp"
    );
    expect(SCENIC_SCENES[9].getFramePath(239)).toBe(
      "/media/terrace/frame_240.webp"
    );
    expect(SCENIC_SCENES[11].getFramePath(9)).toBe(
      "/media/triple_arches/frame_010.webp"
    );
  });

  it("computes symmetric ping-pong target frames, linear target frames, and clamps progress", () => {
    // Ping-pong symmetry over 240 frames (indices 0..239)
    expect(computeScenicTargetFrame(0, 240, true)).toBeCloseTo(0, 6);
    expect(computeScenicTargetFrame(0.25, 240, true)).toBeCloseTo(119.5, 6);
    expect(computeScenicTargetFrame(0.5, 240, true)).toBeCloseTo(239, 6);
    expect(computeScenicTargetFrame(0.75, 240, true)).toBeCloseTo(119.5, 6);
    expect(computeScenicTargetFrame(1, 240, true)).toBeCloseTo(0, 6);

    // Linear mode
    expect(computeScenicTargetFrame(0, 240, false)).toBeCloseTo(0, 6);
    expect(computeScenicTargetFrame(0.5, 240, false)).toBeCloseTo(119.5, 6);
    expect(computeScenicTargetFrame(1, 240, false)).toBeCloseTo(239, 6);

    // Out-of-range clamping
    expect(computeScenicTargetFrame(-0.5, 240, true)).toBeCloseTo(0, 6);
    expect(computeScenicTargetFrame(1.5, 240, true)).toBeCloseTo(0, 6);
    expect(computeScenicTargetFrame(-0.5, 240, false)).toBeCloseTo(0, 6);
    expect(computeScenicTargetFrame(1.5, 240, false)).toBeCloseTo(239, 6);
  });

  it("applies lerp pacing, velocity clamping, and clean snap threshold", () => {
    // Gentle lerp when delta * 0.11 <= 2.0
    expect(stepScenicFrame(10, 20, 0.11, 2.0, 0.06)).toBeCloseTo(11.1, 6);
    expect(stepScenicFrame(20, 10, 0.11, 2.0, 0.06)).toBeCloseTo(18.9, 6);

    // Velocity clamp <= 2.0 on large jumps
    expect(stepScenicFrame(0, 239, 0.11, 2.0, 0.06)).toBeCloseTo(2.0, 6);
    expect(stepScenicFrame(239, 0, 0.11, 2.0, 0.06)).toBeCloseTo(237.0, 6);

    // Snap cleanly within threshold
    expect(stepScenicFrame(10, 10.05, 0.11, 2.0, 0.06)).toBe(10.05);
    expect(stepScenicFrame(10, 9.95, 0.11, 2.0, 0.06)).toBe(9.95);
    expect(stepScenicFrame(10, 10.07, 0.11, 2.0, 0.06)).toBeCloseTo(10.0077, 6);
  });
});
