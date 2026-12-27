"use client";

import { useEffect, useRef } from "react";
import { buildScenicPriorityOrder } from "@/lib/terrace-frames";
import {
  computeScenicTargetFrame,
  stepScenicFrame,
} from "@/lib/scenic-scenes";

export interface ScenicFrameCanvasProps {
  totalFrames: number;
  reducedFrameIndex: number;
  posterUrl: string;
  getFramePath: (index: number) => string;
  lightVeil: string;
  darkVeil: string;
  isDark: boolean;
  showSkyHalo?: boolean;
  lightPosterBg?: string;
  darkPosterBg?: string;
  pingPong?: boolean;
  lerpFactor?: number;
  maxStepPerRaf?: number;
}

const MAX_CONCURRENT_DESKTOP = 12;
const MAX_CONCURRENT_MOBILE = 6;
const DEFAULT_LERP_FACTOR = 0.11;
const DEFAULT_MAX_STEP_PER_RAF = 2.0;
const SNAP_THRESHOLD = 0.06;
const MOBILE_MEDIA_QUERY = "(max-width: 768px), (pointer: coarse)";

function drawImageCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  canvasWidth: number,
  canvasHeight: number
): void {
  const iw = img.naturalWidth;
  const ih = img.naturalHeight;
  if (!iw || !ih || canvasWidth <= 0 || canvasHeight <= 0) return;

  const imgRatio = iw / ih;
  const canvasRatio = canvasWidth / canvasHeight;

  let drawW = canvasWidth;
  let drawH = canvasHeight;
  let offsetX = 0;
  let offsetY = 0;

  if (canvasRatio > imgRatio) {
    drawH = canvasWidth / imgRatio;
    offsetY = (canvasHeight - drawH) * 0.5;
  } else {
    drawW = canvasHeight * imgRatio;
    offsetX = (canvasWidth - drawW) * 0.5;
  }

  ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
}

export default function ScenicFrameCanvas({
  totalFrames,
  reducedFrameIndex,
  posterUrl,
  getFramePath,
  lightVeil,
  darkVeil,
  isDark,
  showSkyHalo = false,
  lightPosterBg = "#cde4ef",
  darkPosterBg = "#0a1924",
  pingPong = true,
  lerpFactor = DEFAULT_LERP_FACTOR,
  maxStepPerRaf = DEFAULT_MAX_STEP_PER_RAF,
}: ScenicFrameCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || totalFrames <= 0) return;
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) return;

    const safeTotal = Math.floor(totalFrames);
    const safeReducedIndex = Math.max(
      0,
      Math.min(safeTotal - 1, Math.round(reducedFrameIndex))
    );

    const hasMatchMedia = typeof window.matchMedia === "function";
    const prefersReduced =
      hasMatchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const isMobileLight =
      hasMatchMedia && window.matchMedia(MOBILE_MEDIA_QUERY).matches;
    const frameStep = isMobileLight ? 2 : 1;
    const maxConcurrent = isMobileLight
      ? MAX_CONCURRENT_MOBILE
      : MAX_CONCURRENT_DESKTOP;

    let cancelled = false;
    let rafId = 0;
    let cssWidth = 0;
    let cssHeight = 0;
    let targetFrame = prefersReduced ? safeReducedIndex : 0;
    let currentFrame = prefersReduced ? safeReducedIndex : 0;
    let lastDrawnIdx = -1;
    let drewPoster = false;

    const frames: (HTMLImageElement | null)[] = new Array(safeTotal).fill(null);
    const loaded: boolean[] = new Array(safeTotal).fill(false);
    const activeImages = new Set<HTMLImageElement>();

    const posterImg = new Image();
    posterImg.decoding = "async";
    activeImages.add(posterImg);

    const findNearestLoadedIndex = (desiredIdx: number): number => {
      if (loaded[desiredIdx]) return desiredIdx;
      for (let d = 1; d < safeTotal; d += 1) {
        const up = desiredIdx + d;
        if (up < safeTotal && loaded[up]) return up;
        const down = desiredIdx - d;
        if (down >= 0 && loaded[down]) return down;
      }
      return -1;
    };

    const drawBestFrame = (desiredIdx: number, force = false): void => {
      if (cancelled || cssWidth <= 0 || cssHeight <= 0) return;
      const clamped = Math.max(0, Math.min(safeTotal - 1, Math.round(desiredIdx)));
      const bestIdx = findNearestLoadedIndex(clamped);

      if (bestIdx !== -1) {
        const img = frames[bestIdx];
        if (!img) return;
        if (!force && bestIdx === lastDrawnIdx) return;
        drawImageCover(ctx, img, cssWidth, cssHeight);
        lastDrawnIdx = bestIdx;
        drewPoster = false;
        return;
      }

      if (
        posterImg.complete &&
        posterImg.naturalWidth > 0 &&
        (force || !drewPoster)
      ) {
        drawImageCover(ctx, posterImg, cssWidth, cssHeight);
        drewPoster = true;
      }
    };

    const computeTargetFrame = (): number => {
      if (prefersReduced) return safeReducedIndex;
      const maxScroll = Math.max(
        0,
        document.documentElement.scrollHeight - window.innerHeight
      );
      if (maxScroll <= 0) return 0;
      const scrollY = window.scrollY || window.pageYOffset || 0;
      const progress = Math.max(0, Math.min(1, scrollY / maxScroll));
      return computeScenicTargetFrame(progress, safeTotal, pingPong);
    };

    const tick = (): void => {
      rafId = 0;
      if (cancelled || document.hidden) return;

      currentFrame = stepScenicFrame(
        currentFrame,
        targetFrame,
        lerpFactor,
        maxStepPerRaf,
        SNAP_THRESHOLD
      );

      drawBestFrame(Math.round(currentFrame));

      if (Math.abs(targetFrame - currentFrame) > SNAP_THRESHOLD) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const scheduleTick = (): void => {
      if (cancelled || document.hidden || rafId) return;
      rafId = requestAnimationFrame(tick);
    };

    const resizeCanvas = (): void => {
      if (cancelled) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      cssWidth = Math.max(1, window.innerWidth);
      cssHeight = Math.max(1, window.innerHeight);
      const pixelWidth = Math.round(cssWidth * dpr);
      const pixelHeight = Math.round(cssHeight * dpr);

      if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
        canvas.width = pixelWidth;
        canvas.height = pixelHeight;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      targetFrame = computeTargetFrame();
      if (prefersReduced) {
        currentFrame = safeReducedIndex;
      }
      drawBestFrame(Math.round(currentFrame), true);
    };

    const handleScroll = (): void => {
      if (prefersReduced) return;
      targetFrame = computeTargetFrame();
      scheduleTick();
    };

    const handleResize = (): void => {
      resizeCanvas();
      if (!prefersReduced) {
        targetFrame = computeTargetFrame();
        scheduleTick();
      }
    };

    const handleVisibilityChange = (): void => {
      if (document.hidden) {
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
        return;
      }
      targetFrame = computeTargetFrame();
      if (Math.abs(targetFrame - currentFrame) > SNAP_THRESHOLD) {
        scheduleTick();
      } else {
        drawBestFrame(Math.round(currentFrame), true);
      }
    };

    const handleFrameLoaded = (idx: number, img: HTMLImageElement): void => {
      activeImages.delete(img);
      if (cancelled) return;
      frames[idx] = img;
      loaded[idx] = true;

      const curIdx = Math.max(0, Math.min(safeTotal - 1, Math.round(currentFrame)));
      if (
        idx === curIdx ||
        lastDrawnIdx === -1 ||
        Math.abs(idx - curIdx) < Math.abs(lastDrawnIdx - curIdx)
      ) {
        drawBestFrame(curIdx, true);
      }
    };

    const handleFrameError = (img: HTMLImageElement): void => {
      activeImages.delete(img);
    };

    posterImg.onload = () => {
      activeImages.delete(posterImg);
      if (cancelled) return;
      if (lastDrawnIdx === -1) {
        drawBestFrame(Math.round(currentFrame), true);
      }
    };
    posterImg.onerror = () => {
      activeImages.delete(posterImg);
    };
    posterImg.src = posterUrl;

    resizeCanvas();
    if (!prefersReduced) {
      targetFrame = computeTargetFrame();
      currentFrame = targetFrame;
    }

    const loadOrder = prefersReduced
      ? [safeReducedIndex]
      : buildScenicPriorityOrder(safeTotal, frameStep);

    let cursor = 0;
    let inFlight = 0;

    const pumpQueue = (): void => {
      if (cancelled) return;
      while (inFlight < maxConcurrent && cursor < loadOrder.length) {
        const idx = loadOrder[cursor];
        cursor += 1;
        inFlight += 1;

        const img = new Image();
        img.decoding = "async";
        activeImages.add(img);

        img.onload = () => {
          inFlight -= 1;
          handleFrameLoaded(idx, img);
          pumpQueue();
        };
        img.onerror = () => {
          inFlight -= 1;
          handleFrameError(img);
          pumpQueue();
        };
        img.src = getFramePath(idx);
      }
    };

    pumpQueue();

    const resizeObserver =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => {
            if (cancelled || prefersReduced) return;
            targetFrame = computeTargetFrame();
            scheduleTick();
          })
        : null;
    resizeObserver?.observe(document.documentElement);

    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("resize", handleResize, { passive: true });
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      cancelled = true;
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      resizeObserver?.disconnect();
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("resize", handleResize);
      document.removeEventListener("visibilitychange", handleVisibilityChange);

      activeImages.forEach((img) => {
        img.onload = null;
        img.onerror = null;
      });
      activeImages.clear();
    };
  }, [
    totalFrames,
    reducedFrameIndex,
    posterUrl,
    getFramePath,
    pingPong,
    lerpFactor,
    maxStepPerRaf,
  ]);

  return (
    <>
      {/* Fallback Poster */}
      <div
        aria-hidden="true"
        className="fixed inset-0 w-full h-[100dvh] z-0 pointer-events-none"
        style={{
          background: isDark
            ? `${darkPosterBg} url('${posterUrl}') center / cover no-repeat`
            : `${lightPosterBg} url('${posterUrl}') center / cover no-repeat`,
        }}
      />

      {/* Scroll-Scrubbed WebP Canvas */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="fixed inset-0 w-full h-[100dvh] z-0 pointer-events-none block"
      />

      {/* Atmosphere Veil */}
      <div
        aria-hidden="true"
        className="fixed inset-0 w-full h-[100dvh] z-[1] pointer-events-none transition-colors duration-300"
        style={{
          background: isDark ? darkVeil : lightVeil,
        }}
      />

      {/* Optional Top-Right Sky Halo (hidden in dark mode) */}
      {showSkyHalo && (
        <div
          aria-hidden="true"
          className="fixed z-[1] pointer-events-none transition-opacity duration-300"
          style={{
            insetBlockStart: "-10dvh",
            insetInlineEnd: "-6vw",
            width: "68vw",
            height: "58dvh",
            opacity: isDark ? 0 : 1,
            background:
              "radial-gradient(ellipse at center, rgba(244, 250, 254, 0.42) 0%, rgba(235, 247, 252, 0.18) 46%, rgba(235, 247, 252, 0) 76%)",
          }}
        />
      )}
    </>
  );
}
