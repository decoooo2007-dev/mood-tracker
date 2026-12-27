import {
  getTerraceFramePath,
  TERRACE_POSTER_URL,
  TERRACE_REDUCED_FRAME_INDEX,
  TERRACE_TOTAL_FRAMES,
} from "@/lib/terrace-frames";

export type ScenicSceneKey =
  | "mashrabiya-arcade"
  | "sunlit-terrace"
  | "triple-arches";

export interface ScenicSceneConfig {
  id: ScenicSceneKey;
  paletteId: number;
  totalFrames: number;
  reducedFrameIndex: number;
  posterUrl: string;
  frameDir: string;
  getFramePath: (index: number) => string;
  lightPosterBg: string;
  darkPosterBg: string;
  lightVeil: string;
  darkVeil: string;
  showSkyHalo: boolean;
  pingPong: boolean;
}

export function getScenicFramePath(
  frameDir: string,
  totalFrames: number,
  index: number
): string {
  const safeTotal = Number.isFinite(totalFrames)
    ? Math.max(1, Math.floor(totalFrames))
    : 1;
  const safeIndex = Number.isFinite(index) ? Math.round(index) : 0;
  const clamped = Math.max(0, Math.min(safeTotal - 1, safeIndex));
  return `${frameDir}/frame_${String(clamped + 1).padStart(3, "0")}.webp`;
}

export function computeScenicTargetFrame(
  scrollProgress: number,
  totalFrames: number,
  pingPong: boolean
): number {
  const safeProgress = Number.isFinite(scrollProgress) ? scrollProgress : 0;
  const progress = Math.max(0, Math.min(1, safeProgress));
  const safeTotal = Number.isFinite(totalFrames)
    ? Math.max(1, Math.floor(totalFrames))
    : 1;
  if (pingPong) {
    const p = progress <= 0.5 ? progress * 2 : (1 - progress) * 2;
    return p * (safeTotal - 1);
  }
  return progress * (safeTotal - 1);
}

export function stepScenicFrame(
  currentFrame: number,
  targetFrame: number,
  lerpFactor: number,
  maxStepPerRaf: number,
  snapThreshold: number
): number {
  const diff = targetFrame - currentFrame;
  if (Math.abs(diff) <= snapThreshold) {
    return targetFrame;
  }
  const step = Math.max(
    -maxStepPerRaf,
    Math.min(maxStepPerRaf, diff * lerpFactor)
  );
  return currentFrame + step;
}

const MASHRABIYA_FRAME_DIR = "/media/mashrabiya_arcade";
const MASHRABIYA_TOTAL_FRAMES = 240;

const TRIPLE_ARCHES_FRAME_DIR = "/media/triple_arches";
const TRIPLE_ARCHES_TOTAL_FRAMES = 240;

const getMashrabiyaFramePath = (index: number): string =>
  getScenicFramePath(MASHRABIYA_FRAME_DIR, MASHRABIYA_TOTAL_FRAMES, index);

const getTripleArchesFramePath = (index: number): string =>
  getScenicFramePath(TRIPLE_ARCHES_FRAME_DIR, TRIPLE_ARCHES_TOTAL_FRAMES, index);

export const SCENIC_SCENES: Record<number, ScenicSceneConfig> = {
  10: {
    id: "mashrabiya-arcade",
    paletteId: 10,
    totalFrames: MASHRABIYA_TOTAL_FRAMES,
    reducedFrameIndex: 119,
    posterUrl: "/media/mashrabiya_arcade/poster_20_mashrabiya_arcade.jpg",
    frameDir: MASHRABIYA_FRAME_DIR,
    getFramePath: getMashrabiyaFramePath,
    lightPosterBg: "#e8decb",
    darkPosterBg: "#16120e",
    lightVeil:
      "linear-gradient(180deg, rgba(247,242,232,0.52) 0%, rgba(245,238,226,0.28) 46%, rgba(235,224,205,0.58) 100%)",
    darkVeil:
      "linear-gradient(180deg, rgba(16,13,10,0.68) 0%, rgba(20,16,12,0.52) 48%, rgba(12,10,8,0.78) 100%)",
    showSkyHalo: false,
    pingPong: true,
  },
  9: {
    id: "sunlit-terrace",
    paletteId: 9,
    totalFrames: TERRACE_TOTAL_FRAMES,
    reducedFrameIndex: TERRACE_REDUCED_FRAME_INDEX,
    posterUrl: TERRACE_POSTER_URL,
    frameDir: "/media/terrace",
    getFramePath: getTerraceFramePath,
    lightPosterBg: "#cde4ef",
    darkPosterBg: "#0a1924",
    lightVeil:
      "linear-gradient(180deg, rgba(232, 245, 251, 0.36) 0%, rgba(244, 250, 253, 0.10) 34%, rgba(255, 252, 247, 0.06) 66%, rgba(246, 241, 233, 0.24) 100%)",
    darkVeil:
      "linear-gradient(180deg, rgba(8, 22, 34, 0.72) 0%, rgba(10, 25, 36, 0.64) 45%, rgba(11, 29, 46, 0.80) 100%)",
    showSkyHalo: true,
    pingPong: true,
  },
  11: {
    id: "triple-arches",
    paletteId: 11,
    totalFrames: TRIPLE_ARCHES_TOTAL_FRAMES,
    reducedFrameIndex: 119,
    posterUrl: "/media/triple_arches/poster_19_triple_arches.jpg",
    frameDir: TRIPLE_ARCHES_FRAME_DIR,
    getFramePath: getTripleArchesFramePath,
    lightPosterBg: "#ebe3d4",
    darkPosterBg: "#15120f",
    lightVeil:
      "linear-gradient(180deg, rgba(248,243,234,0.50) 0%, rgba(246,240,230,0.24) 48%, rgba(236,227,210,0.56) 100%)",
    darkVeil:
      "linear-gradient(180deg, rgba(15,13,11,0.66) 0%, rgba(18,16,13,0.50) 48%, rgba(12,10,9,0.76) 100%)",
    showSkyHalo: false,
    pingPong: true,
  },
};

export function getScenicSceneByPaletteId(
  paletteId: number
): ScenicSceneConfig | null {
  return Object.prototype.hasOwnProperty.call(SCENIC_SCENES, paletteId)
    ? SCENIC_SCENES[paletteId]
    : null;
}
