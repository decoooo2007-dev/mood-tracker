"use client";

import ScenicFrameCanvas from "@/components/ui/ScenicFrameCanvas";
import {
  getTerraceFramePath,
  TERRACE_POSTER_URL,
  TERRACE_REDUCED_FRAME_INDEX,
  TERRACE_TOTAL_FRAMES,
} from "@/lib/terrace-frames";

interface SunlitTerraceCanvasProps {
  isDark: boolean;
}

const TERRACE_LIGHT_VEIL =
  "linear-gradient(180deg, rgba(232, 245, 251, 0.36) 0%, rgba(244, 250, 253, 0.10) 34%, rgba(255, 252, 247, 0.06) 66%, rgba(246, 241, 233, 0.24) 100%)";

const TERRACE_DARK_VEIL =
  "linear-gradient(180deg, rgba(8, 22, 34, 0.72) 0%, rgba(10, 25, 36, 0.64) 45%, rgba(11, 29, 46, 0.80) 100%)";

export default function SunlitTerraceCanvas({ isDark }: SunlitTerraceCanvasProps) {
  return (
    <ScenicFrameCanvas
      totalFrames={TERRACE_TOTAL_FRAMES}
      reducedFrameIndex={TERRACE_REDUCED_FRAME_INDEX}
      posterUrl={TERRACE_POSTER_URL}
      getFramePath={getTerraceFramePath}
      lightVeil={TERRACE_LIGHT_VEIL}
      darkVeil={TERRACE_DARK_VEIL}
      lightPosterBg="#cde4ef"
      darkPosterBg="#0a1924"
      isDark={isDark}
      showSkyHalo
      pingPong
    />
  );
}
