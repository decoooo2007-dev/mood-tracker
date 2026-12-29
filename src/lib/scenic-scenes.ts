import {
  getTerraceFramePath,
  TERRACE_POSTER_URL,
  TERRACE_REDUCED_FRAME_INDEX,
  TERRACE_TOTAL_FRAMES,
} from "@/lib/terrace-frames";

export type ScenicSceneKey =
  | "cloud-arches"
  | "mashrabiya-arcade"
  | "nile-canal"
  | "nile-canal-ambient"
  | "olive-terrace"
  | "olive-terrace-ambient"
  | "sunlit-terrace"
  | "triple-arches";

export type ScenicRenderMode = "frames" | "video-scrub" | "video-ambient";

export interface ScenicSceneConfig {
  id: ScenicSceneKey;
  paletteId: number;
  renderMode: ScenicRenderMode;
  totalFrames: number;
  reducedFrameIndex: number;
  posterUrl: string;
  frameDir: string;
  videoSrc?: string;
  ambientVideoSrc?: string;
  getFramePath: (index: number) => string;
  lightPosterBg: string;
  darkPosterBg: string;
  lightVeil: string;
  darkVeil: string;
  showSkyHalo: boolean;
  pingPong: boolean;
  seamlessLoop: boolean;
  badgeEn: string;
  badgeAr: string;
}

export const SCENIC_PIXELS_PER_FRAME = 16;
export const SCENIC_DEFAULT_LERP_FACTOR = 0.16;
export const SCENIC_DEFAULT_MAX_STEP_PER_RAF = 8.0;
export const SCENIC_SNAP_THRESHOLD = 0.02;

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

export interface ScenicScrollOptions {
  pingPong?: boolean;
  seamlessLoop?: boolean;
  pixelsPerFrame?: number;
}

export function computeScenicTargetFrameFromScroll(
  scrollY: number,
  maxScroll: number,
  totalFrames: number,
  options: ScenicScrollOptions = {}
): number {
  const safeTotal = Number.isFinite(totalFrames)
    ? Math.max(1, Math.floor(totalFrames))
    : 1;
  if (!Number.isFinite(maxScroll) || maxScroll <= 0 || safeTotal <= 1) {
    return 0;
  }

  const pixelsPerFrame =
    Number.isFinite(options.pixelsPerFrame) && (options.pixelsPerFrame ?? 0) > 0
      ? Number(options.pixelsPerFrame)
      : SCENIC_PIXELS_PER_FRAME;
  const minSpanPx = (safeTotal - 1) * pixelsPerFrame;
  const effectiveSpanPx = Math.max(maxScroll * 2, minSpanPx);
  const safeScrollY = Math.max(0, Number.isFinite(scrollY) ? scrollY : 0);

  if (options.seamlessLoop) {
    const cycleProgress = (safeScrollY / effectiveSpanPx) % 1;
    return cycleProgress * (safeTotal - 1);
  }

  if (options.pingPong) {
    const phase = (safeScrollY / (effectiveSpanPx * 2)) % 1;
    const triangle = phase <= 0.5 ? phase * 2 : (1 - phase) * 2;
    return triangle * (safeTotal - 1);
  }

  const cycle = safeScrollY / effectiveSpanPx;
  if (cycle <= 1) {
    return cycle * (safeTotal - 1);
  }
  const mod = cycle % 2;
  const reverse = mod <= 1 ? mod : 2 - mod;
  return Math.max(0, Math.min(1, reverse)) * (safeTotal - 1);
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

const CLOUD_ARCHES_FRAME_DIR = "/media/cloud_arches";
const CLOUD_ARCHES_TOTAL_FRAMES = 240;

const MASHRABIYA_FRAME_DIR = "/media/mashrabiya_arcade";
const MASHRABIYA_TOTAL_FRAMES = 240;

const NILE_CANAL_FRAME_DIR = "/media/nile_canal";
const NILE_CANAL_TOTAL_FRAMES = 240;

const OLIVE_TERRACE_FRAME_DIR = "/media/olive_terrace";
const OLIVE_TERRACE_TOTAL_FRAMES = 240;

const TRIPLE_ARCHES_FRAME_DIR = "/media/triple_arches";
const TRIPLE_ARCHES_TOTAL_FRAMES = 240;

const getCloudArchesFramePath = (index: number): string =>
  getScenicFramePath(CLOUD_ARCHES_FRAME_DIR, CLOUD_ARCHES_TOTAL_FRAMES, index);

const getMashrabiyaFramePath = (index: number): string =>
  getScenicFramePath(MASHRABIYA_FRAME_DIR, MASHRABIYA_TOTAL_FRAMES, index);

const getNileCanalFramePath = (index: number): string =>
  getScenicFramePath(NILE_CANAL_FRAME_DIR, NILE_CANAL_TOTAL_FRAMES, index);

const getOliveTerraceFramePath = (index: number): string =>
  getScenicFramePath(OLIVE_TERRACE_FRAME_DIR, OLIVE_TERRACE_TOTAL_FRAMES, index);

const getTripleArchesFramePath = (index: number): string =>
  getScenicFramePath(TRIPLE_ARCHES_FRAME_DIR, TRIPLE_ARCHES_TOTAL_FRAMES, index);

export const SCENIC_SCENES: Record<number, ScenicSceneConfig> = {
  16: {
    id: "cloud-arches",
    paletteId: 16,
    renderMode: "video-ambient",
    totalFrames: CLOUD_ARCHES_TOTAL_FRAMES,
    reducedFrameIndex: 119,
    posterUrl: "/media/cloud_arches/poster_23_cloud_arches.jpg",
    frameDir: CLOUD_ARCHES_FRAME_DIR,
    videoSrc: "/media/cloud_arches/ambient_loop.mp4?v=1",
    getFramePath: getCloudArchesFramePath,
    lightPosterBg: "#e3ecf2",
    darkPosterBg: "#0f1720",
    lightVeil:
      "linear-gradient(180deg, rgba(235,244,250,0.34) 0%, rgba(246,249,252,0.16) 46%, rgba(232,226,214,0.42) 100%)",
    darkVeil:
      "linear-gradient(180deg, rgba(11,18,26,0.70) 0%, rgba(16,24,33,0.56) 48%, rgba(10,15,22,0.78) 100%)",
    showSkyHalo: true,
    pingPong: false,
    seamlessLoop: true,
    badgeEn: "Live Loop",
    badgeAr: "فيديو مستمر",
  },
  10: {
    id: "mashrabiya-arcade",
    paletteId: 10,
    renderMode: "frames",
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
    pingPong: false,
    seamlessLoop: false,
    badgeEn: "Bitmap Scrub",
    badgeAr: "إطارات ذكية",
  },
  12: {
    id: "nile-canal",
    paletteId: 12,
    renderMode: "frames",
    totalFrames: NILE_CANAL_TOTAL_FRAMES,
    reducedFrameIndex: 119,
    posterUrl: "/media/nile_canal/poster_21_nile_canal.jpg",
    frameDir: NILE_CANAL_FRAME_DIR,
    ambientVideoSrc: "/media/nile_canal/ambient_loop.mp4?v=oneway2",
    getFramePath: getNileCanalFramePath,
    lightPosterBg: "#dfe8e2",
    darkPosterBg: "#0f1716",
    lightVeil:
      "linear-gradient(180deg, rgba(242,247,244,0.46) 0%, rgba(238,244,239,0.20) 48%, rgba(227,235,224,0.48) 100%)",
    darkVeil:
      "linear-gradient(180deg, rgba(12,20,19,0.70) 0%, rgba(15,24,22,0.56) 48%, rgba(10,16,15,0.78) 100%)",
    showSkyHalo: false,
    pingPong: false,
    seamlessLoop: true,
    badgeEn: "Bitmap Scrub",
    badgeAr: "إطارات ذكية",
  },
  13: {
    id: "olive-terrace",
    paletteId: 13,
    renderMode: "video-scrub",
    totalFrames: OLIVE_TERRACE_TOTAL_FRAMES,
    reducedFrameIndex: 119,
    posterUrl: "/media/olive_terrace/poster_22_olive_terrace.jpg",
    frameDir: OLIVE_TERRACE_FRAME_DIR,
    videoSrc: "/media/olive_terrace/scrub_g1.mp4",
    ambientVideoSrc: "/media/olive_terrace/ambient_loop.mp4?v=oneway2",
    getFramePath: getOliveTerraceFramePath,
    lightPosterBg: "#e8e3d6",
    darkPosterBg: "#141813",
    lightVeil:
      "linear-gradient(180deg, rgba(246,243,235,0.48) 0%, rgba(242,239,229,0.22) 48%, rgba(232,226,211,0.50) 100%)",
    darkVeil:
      "linear-gradient(180deg, rgba(16,20,15,0.70) 0%, rgba(20,25,19,0.56) 48%, rgba(12,16,12,0.78) 100%)",
    showSkyHalo: false,
    pingPong: false,
    seamlessLoop: true,
    badgeEn: "Video Scrub",
    badgeAr: "فيديو بالتمرير",
  },
  14: {
    id: "nile-canal-ambient",
    paletteId: 14,
    renderMode: "video-ambient",
    totalFrames: NILE_CANAL_TOTAL_FRAMES,
    reducedFrameIndex: 119,
    posterUrl: "/media/nile_canal/poster_21_nile_canal.jpg",
    frameDir: NILE_CANAL_FRAME_DIR,
    videoSrc: "/media/nile_canal/ambient_loop.mp4?v=oneway2",
    getFramePath: getNileCanalFramePath,
    lightPosterBg: "#dfe8e2",
    darkPosterBg: "#0f1716",
    lightVeil:
      "linear-gradient(180deg, rgba(242,247,244,0.46) 0%, rgba(238,244,239,0.20) 48%, rgba(227,235,224,0.48) 100%)",
    darkVeil:
      "linear-gradient(180deg, rgba(12,20,19,0.70) 0%, rgba(15,24,22,0.56) 48%, rgba(10,16,15,0.78) 100%)",
    showSkyHalo: false,
    pingPong: false,
    seamlessLoop: true,
    badgeEn: "Live Loop",
    badgeAr: "فيديو مستمر",
  },
  15: {
    id: "olive-terrace-ambient",
    paletteId: 15,
    renderMode: "video-ambient",
    totalFrames: OLIVE_TERRACE_TOTAL_FRAMES,
    reducedFrameIndex: 119,
    posterUrl: "/media/olive_terrace/poster_22_olive_terrace.jpg",
    frameDir: OLIVE_TERRACE_FRAME_DIR,
    videoSrc: "/media/olive_terrace/ambient_loop.mp4?v=oneway2",
    getFramePath: getOliveTerraceFramePath,
    lightPosterBg: "#e8e3d6",
    darkPosterBg: "#141813",
    lightVeil:
      "linear-gradient(180deg, rgba(246,243,235,0.48) 0%, rgba(242,239,229,0.22) 48%, rgba(232,226,211,0.50) 100%)",
    darkVeil:
      "linear-gradient(180deg, rgba(16,20,15,0.70) 0%, rgba(20,25,19,0.56) 48%, rgba(12,16,12,0.78) 100%)",
    showSkyHalo: false,
    pingPong: false,
    seamlessLoop: true,
    badgeEn: "Live Loop",
    badgeAr: "فيديو مستمر",
  },
  9: {
    id: "sunlit-terrace",
    paletteId: 9,
    renderMode: "frames",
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
    pingPong: false,
    seamlessLoop: false,
    badgeEn: "Bitmap Scrub",
    badgeAr: "إطارات ذكية",
  },
  11: {
    id: "triple-arches",
    paletteId: 11,
    renderMode: "frames",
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
    pingPong: false,
    seamlessLoop: false,
    badgeEn: "Bitmap Scrub",
    badgeAr: "إطارات ذكية",
  },
};

export function getScenicSceneByPaletteId(
  paletteId: number
): ScenicSceneConfig | null {
  return Object.prototype.hasOwnProperty.call(SCENIC_SCENES, paletteId)
    ? SCENIC_SCENES[paletteId]
    : null;
}
