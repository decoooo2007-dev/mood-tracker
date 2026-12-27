"use client";

import { useEffect, useRef } from "react";
import {
  computeScenicTargetFrameFromScroll,
  SCENIC_DEFAULT_LERP_FACTOR,
  SCENIC_DEFAULT_MAX_STEP_PER_RAF,
  SCENIC_PIXELS_PER_FRAME,
  SCENIC_SNAP_THRESHOLD,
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
  seamlessLoop?: boolean;
  pixelsPerFrame?: number;
  lerpFactor?: number;
  maxStepPerRaf?: number;
}

const MAX_CONCURRENT_DESKTOP = 6;
const MAX_CONCURRENT_MOBILE = 4;
const MAX_CACHED_FRAMES = 32;
const MOBILE_MEDIA_QUERY = "(max-width: 768px), (pointer: coarse)";

interface NetworkInformationLike {
  saveData?: boolean;
  effectiveType?: string;
}

function isConstrainedConnection(): boolean {
  if (typeof navigator === "undefined") return false;
  const conn = (navigator as Navigator & { connection?: NetworkInformationLike })
    .connection;
  if (!conn) return false;
  if (conn.saveData === true) return true;
  const eff = (conn.effectiveType || "").toLowerCase();
  return eff === "slow-2g" || eff === "2g";
}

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

function buildAnchorIndices(total: number): number[] {
  if (total <= 1) return [0];
  const stride = Math.max(1, Math.floor(total / 16));
  const seen = new Set<number>([0, total - 1]);
  const list: number[] = [0, total - 1];
  for (let i = stride; i < total - 1; i += stride) {
    if (!seen.has(i)) {
      seen.add(i);
      list.push(i);
    }
  }
  return list;
}

function releaseImage(img: HTMLImageElement | null | undefined): void {
  if (!img) return;
  img.onload = null;
  img.onerror = null;
  img.src = "";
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
  pingPong = false,
  seamlessLoop = false,
  pixelsPerFrame = SCENIC_PIXELS_PER_FRAME,
  lerpFactor = SCENIC_DEFAULT_LERP_FACTOR,
  maxStepPerRaf = SCENIC_DEFAULT_MAX_STEP_PER_RAF,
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
    const constrainedNetwork = isConstrainedConnection();
    const frameStep = isMobileLight ? 2 : 1;
    const maxConcurrent = isMobileLight
      ? MAX_CONCURRENT_MOBILE
      : MAX_CONCURRENT_DESKTOP;

    let cancelled = false;
    let rafId = 0;
    let idleTimerId: ReturnType<typeof setTimeout> | null = null;
    let cssWidth = 0;
    let cssHeight = 0;
    let targetFrame = prefersReduced ? safeReducedIndex : 0;
    let currentFrame = prefersReduced ? safeReducedIndex : 0;
    let lastDrawnIdx = -1;
    let stage1Started = false;
    let stage2Started = false;
    let inFlight = 0;

    // Bounded LRU decoded bitmap cache (<= MAX_CACHED_FRAMES decoded images -> <= ~63 MiB RAM)
    const lruCache = new Map<number, HTMLImageElement>();
    const pendingIndexes = new Set<number>();
    const activeImages = new Set<HTMLImageElement>();
    const queue: number[] = [];

    const touchLru = (idx: number): HTMLImageElement | null => {
      const img = lruCache.get(idx);
      if (!img) return null;
      lruCache.delete(idx);
      lruCache.set(idx, img);
      return img;
    };

    const evictIfNeeded = (protectedIdx: number): void => {
      while (lruCache.size > MAX_CACHED_FRAMES) {
        let evictedKey: number | null = null;
        for (const key of lruCache.keys()) {
          if (key === protectedIdx || key === lastDrawnIdx || key === 0) {
            continue;
          }
          evictedKey = key;
          break;
        }
        if (evictedKey === null) break;
        const oldImg = lruCache.get(evictedKey);
        lruCache.delete(evictedKey);
        releaseImage(oldImg);
      }
    };

    const findNearestLoadedIndex = (desiredIdx: number): number => {
      if (lruCache.has(desiredIdx)) return desiredIdx;
      let best = -1;
      let bestDist = Infinity;
      for (const key of lruCache.keys()) {
        const dist = Math.abs(key - desiredIdx);
        if (dist < bestDist) {
          bestDist = dist;
          best = key;
        }
      }
      return best;
    };

    const drawBestFrame = (desiredIdx: number, force = false): void => {
      if (cancelled || cssWidth <= 0 || cssHeight <= 0) return;
      const clamped = Math.max(0, Math.min(safeTotal - 1, Math.round(desiredIdx)));
      const bestIdx = findNearestLoadedIndex(clamped);
      if (bestIdx === -1) return;

      const img = touchLru(bestIdx);
      if (!img) return;
      if (!force && bestIdx === lastDrawnIdx) return;
      drawImageCover(ctx, img, cssWidth, cssHeight);
      lastDrawnIdx = bestIdx;
    };

    const getMaxScroll = (): number =>
      Math.max(0, document.documentElement.scrollHeight - window.innerHeight);

    const computeTargetFrame = (): number => {
      if (prefersReduced) return safeReducedIndex;
      const maxScroll = getMaxScroll();
      if (maxScroll <= 0) return 0;
      const scrollY = window.scrollY || window.pageYOffset || 0;
      return computeScenicTargetFrameFromScroll(scrollY, maxScroll, safeTotal, {
        pingPong,
        seamlessLoop,
        pixelsPerFrame,
      });
    };

    const enqueueIndices = (indices: number[], prioritize = false): void => {
      const additions: number[] = [];
      for (const raw of indices) {
        const idx = Math.max(0, Math.min(safeTotal - 1, Math.round(raw)));
        if (lruCache.has(idx) || pendingIndexes.has(idx)) continue;
        if (queue.includes(idx)) {
          if (prioritize) {
            const existingPos = queue.indexOf(idx);
            if (existingPos !== -1) queue.splice(existingPos, 1);
            additions.push(idx);
          }
          continue;
        }
        additions.push(idx);
      }
      if (prioritize && additions.length > 0) {
        queue.unshift(...additions);
      } else if (additions.length > 0) {
        queue.push(...additions);
      }
      pumpQueue();
    };

    const enqueueWindowAround = (centerIdx: number): void => {
      if (prefersReduced || constrainedNetwork) return;
      const snappedCenter = Math.max(
        0,
        Math.min(safeTotal - 1, Math.round(centerIdx / frameStep) * frameStep)
      );
      const halfWindow = Math.floor((MAX_CACHED_FRAMES - 4) / 2);
      const wanted: number[] = [];
      for (let d = 0; d <= halfWindow; d += 1) {
        const up = snappedCenter + d * frameStep;
        if (up < safeTotal) wanted.push(up);
        const down = snappedCenter - d * frameStep;
        if (d > 0 && down >= 0) wanted.push(down);
      }
      // Trim distant pending requests so rapid scrolling stays responsive
      if (queue.length > MAX_CACHED_FRAMES) {
        queue.length = MAX_CACHED_FRAMES;
      }
      enqueueIndices(wanted, true);
    };

    const handleFrameLoaded = (idx: number, img: HTMLImageElement): void => {
      pendingIndexes.delete(idx);
      activeImages.delete(img);
      if (cancelled) {
        releaseImage(img);
        return;
      }
      lruCache.set(idx, img);
      const curIdx = Math.max(0, Math.min(safeTotal - 1, Math.round(currentFrame)));
      evictIfNeeded(curIdx);

      if (
        idx === curIdx ||
        lastDrawnIdx === -1 ||
        Math.abs(idx - curIdx) < Math.abs(lastDrawnIdx - curIdx)
      ) {
        drawBestFrame(curIdx, true);
      }
    };

    const handleFrameError = (idx: number, img: HTMLImageElement): void => {
      pendingIndexes.delete(idx);
      activeImages.delete(img);
      releaseImage(img);
    };

    function pumpQueue(): void {
      if (cancelled) return;
      while (inFlight < maxConcurrent && queue.length > 0) {
        const idx = queue.shift()!;
        if (lruCache.has(idx) || pendingIndexes.has(idx)) continue;
        pendingIndexes.add(idx);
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
          handleFrameError(idx, img);
          pumpQueue();
        };
        img.src = getFramePath(idx);
      }
    }

    const startStage2 = (): void => {
      if (cancelled || stage2Started || prefersReduced || constrainedNetwork) return;
      if (getMaxScroll() <= 0) return;
      stage2Started = true;
      enqueueWindowAround(Math.round(targetFrame));
    };

    const startProgressiveIfScrollable = (): void => {
      if (cancelled || prefersReduced || constrainedNetwork) return;
      if (getMaxScroll() <= 0) return;

      if (!stage1Started) {
        stage1Started = true;
        enqueueIndices(buildAnchorIndices(safeTotal));
      }

      if (!stage2Started && idleTimerId === null) {
        idleTimerId = setTimeout(() => {
          idleTimerId = null;
          startStage2();
        }, 800);
      }
    };

    const tick = (): void => {
      rafId = 0;
      if (cancelled || document.hidden) return;

      currentFrame = stepScenicFrame(
        currentFrame,
        targetFrame,
        lerpFactor,
        maxStepPerRaf,
        SCENIC_SNAP_THRESHOLD
      );

      drawBestFrame(Math.round(currentFrame));

      if (Math.abs(targetFrame - currentFrame) > SCENIC_SNAP_THRESHOLD) {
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
      startProgressiveIfScrollable();
      startStage2();
      targetFrame = computeTargetFrame();
      enqueueWindowAround(Math.round(targetFrame));
      scheduleTick();
    };

    const handleResize = (): void => {
      resizeCanvas();
      if (!prefersReduced) {
        startProgressiveIfScrollable();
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
      if (Math.abs(targetFrame - currentFrame) > SCENIC_SNAP_THRESHOLD) {
        scheduleTick();
      } else {
        drawBestFrame(Math.round(currentFrame), true);
      }
    };

    resizeCanvas();
    if (!prefersReduced) {
      targetFrame = computeTargetFrame();
      currentFrame = targetFrame;
    }

    // Always load only 1 crisp frame on initial mount (/login & saveData stop here!)
    if (prefersReduced) {
      enqueueIndices([safeReducedIndex]);
    } else {
      enqueueIndices([0]);
      startProgressiveIfScrollable();
    }

    const resizeObserver =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => {
            if (cancelled || prefersReduced) return;
            startProgressiveIfScrollable();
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
      if (idleTimerId !== null) {
        clearTimeout(idleTimerId);
        idleTimerId = null;
      }
      resizeObserver?.disconnect();
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("resize", handleResize);
      document.removeEventListener("visibilitychange", handleVisibilityChange);

      activeImages.forEach((img) => releaseImage(img));
      activeImages.clear();
      lruCache.forEach((img) => releaseImage(img));
      lruCache.clear();
      pendingIndexes.clear();
      queue.length = 0;
    };
  }, [
    totalFrames,
    reducedFrameIndex,
    posterUrl,
    getFramePath,
    pingPong,
    seamlessLoop,
    pixelsPerFrame,
    lerpFactor,
    maxStepPerRaf,
  ]);

  return (
    <>
      {/* Solid Backdrop + Real High-Priority Fallback Poster (zero duplicate fetch) */}
      <div
        aria-hidden="true"
        className="fixed inset-0 w-full h-[100dvh] z-0 pointer-events-none"
        style={{ backgroundColor: isDark ? darkPosterBg : lightPosterBg }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={posterUrl}
          alt=""
          aria-hidden="true"
          decoding="async"
          fetchPriority="high"
          className="w-full h-full object-cover"
        />
      </div>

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
