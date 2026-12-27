"use client";

import { useEffect, useRef, useState } from "react";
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
  ambientVideoSrc?: string;
  pixelsPerFrame?: number;
  lerpFactor?: number;
  maxStepPerRaf?: number;
}

const MAX_CONCURRENT_DESKTOP = 6;
const MAX_CONCURRENT_MOBILE = 4;
const MOBILE_MEDIA_QUERY = "(max-width: 768px), (pointer: coarse)";

type DecodedFrame = ImageBitmap | HTMLImageElement;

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

function getSourceDimensions(src: DecodedFrame): { w: number; h: number } {
  if (typeof HTMLImageElement !== "undefined" && src instanceof HTMLImageElement) {
    return { w: src.naturalWidth, h: src.naturalHeight };
  }
  return { w: src.width, h: src.height };
}

function drawImageCover(
  ctx: CanvasRenderingContext2D,
  src: DecodedFrame,
  canvasWidth: number,
  canvasHeight: number
): void {
  const { w: iw, h: ih } = getSourceDimensions(src);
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

  ctx.drawImage(src, offsetX, offsetY, drawW, drawH);
}

function releaseDecodedFrame(frame: DecodedFrame | null | undefined): void {
  if (!frame) return;
  if (typeof ImageBitmap !== "undefined" && frame instanceof ImageBitmap) {
    try {
      frame.close();
    } catch {
      // Ignore already closed bitmaps
    }
    return;
  }
  if (typeof HTMLImageElement !== "undefined" && frame instanceof HTMLImageElement) {
    frame.onload = null;
    frame.onerror = null;
    frame.src = "";
  }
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
  ambientVideoSrc,
  pixelsPerFrame = SCENIC_PIXELS_PER_FRAME,
  lerpFactor = SCENIC_DEFAULT_LERP_FACTOR,
  maxStepPerRaf = SCENIC_DEFAULT_MAX_STEP_PER_RAF,
}: ScenicFrameCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ambientVideoRef = useRef<HTMLVideoElement | null>(null);
  const [useAmbientFallback, setUseAmbientFallback] = useState(false);

  // Detect unscrollable pages (/feedback, /login, /offline) and switch cleanly
  // to continuous ambient loop when the scene provides ambientVideoSrc
  useEffect(() => {
    if (!ambientVideoSrc) {
      setUseAmbientFallback(false);
      return;
    }
    const updateScrollable = () => {
      const maxScroll = Math.max(
        0,
        document.documentElement.scrollHeight - window.innerHeight
      );
      setUseAmbientFallback(maxScroll <= 4);
    };
    updateScrollable();
    const ro =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(updateScrollable)
        : null;
    ro?.observe(document.documentElement);
    window.addEventListener("resize", updateScrollable, { passive: true });
    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", updateScrollable);
    };
  }, [ambientVideoSrc]);

  const attachAmbientVideoRef = (node: HTMLVideoElement | null) => {
    ambientVideoRef.current = node;
    if (!node) return;
    node.defaultMuted = true;
    node.muted = true;
    node.playsInline = true;
    node.autoplay = true;
    node.loop = true;
    node.volume = 0;
    node.setAttribute("muted", "");
    node.setAttribute("playsinline", "");
    node.setAttribute("webkit-playsinline", "");
    node.setAttribute("autoplay", "");
    node.setAttribute("loop", "");
  };

  useEffect(() => {
    if (!useAmbientFallback || !ambientVideoSrc) return;
    const video = ambientVideoRef.current;
    if (!video) return;

    const prefersReduced =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) {
      video.pause();
      return;
    }

    let cancelled = false;
    let retries = 0;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const start = () => {
      if (cancelled || document.hidden) return;
      video.muted = true;
      video.defaultMuted = true;
      if (!video.paused && video.readyState >= 2) return;
      const p = video.play();
      if (p && typeof p.catch === "function") {
        p.catch(() => {
          if (!cancelled && retries < 8 && timer === null) {
            retries += 1;
            timer = setTimeout(() => {
              timer = null;
              start();
            }, 350);
          }
        });
      }
    };
    if (video.readyState === 0) video.load();
    start();
    video.addEventListener("loadedmetadata", start);
    video.addEventListener("loadeddata", start);
    video.addEventListener("canplay", start);
    return () => {
      cancelled = true;
      if (timer !== null) clearTimeout(timer);
      video.removeEventListener("loadedmetadata", start);
      video.removeEventListener("loadeddata", start);
      video.removeEventListener("canplay", start);
      video.pause();
    };
  }, [useAmbientFallback, ambientVideoSrc]);

  useEffect(() => {
    if (useAmbientFallback) return;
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
    const canUseImageBitmap =
      typeof createImageBitmap === "function" && typeof fetch === "function";

    let cancelled = false;
    let rafId = 0;
    let cssWidth = 0;
    let cssHeight = 0;
    let targetFrame = prefersReduced ? safeReducedIndex : 0;
    let currentFrame = prefersReduced ? safeReducedIndex : 0;
    let lastDrawnIdx = -1;
    let highestQueuedFrame = -1;
    let inFlight = 0;

    // Pre-decoded GPU-ready frames kept for instant zero-stutter forward & reverse scrubbing
    const decodedFrames = new Map<number, DecodedFrame>();
    const pendingIndexes = new Set<number>();
    const abortControllers = new Set<AbortController>();
    const activeImages = new Set<HTMLImageElement>();
    const queue: number[] = [];

    const findNearestLoadedIndex = (desiredIdx: number): number => {
      if (decodedFrames.has(desiredIdx)) return desiredIdx;
      let best = -1;
      let bestDist = Infinity;
      for (const key of decodedFrames.keys()) {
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

      const src = decodedFrames.get(bestIdx);
      if (!src) return;
      if (!force && bestIdx === lastDrawnIdx) return;
      drawImageCover(ctx, src, cssWidth, cssHeight);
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

    const computeMaxReachableFrame = (): number => {
      const maxScroll = getMaxScroll();
      if (maxScroll <= 0) return 0;
      const maxTarget = computeScenicTargetFrameFromScroll(
        maxScroll,
        maxScroll,
        safeTotal,
        { pingPong, seamlessLoop, pixelsPerFrame }
      );
      return Math.max(0, Math.min(safeTotal - 1, Math.ceil(maxTarget) + 1));
    };

    const enqueueIndices = (indices: number[], prioritize = false): void => {
      const additions: number[] = [];
      for (const raw of indices) {
        const idx = Math.max(0, Math.min(safeTotal - 1, Math.round(raw)));
        if (decodedFrames.has(idx) || pendingIndexes.has(idx) || queue.includes(idx)) {
          continue;
        }
        additions.push(idx);
      }
      if (additions.length === 0) return;
      if (prioritize) {
        queue.unshift(...additions);
      } else {
        queue.push(...additions);
      }
      pumpQueue();
    };

    const preloadReachableRange = (): void => {
      if (cancelled || prefersReduced || constrainedNetwork) return;
      const maxReachable = computeMaxReachableFrame();
      if (maxReachable <= highestQueuedFrame) return;

      // Preload EVERY frame the current page can actually reach so scrolling NEVER waits on network
      const start = Math.max(0, highestQueuedFrame + 1);
      const wanted: number[] = [];
      for (let i = start; i <= maxReachable; i += frameStep) {
        wanted.push(i);
      }
      if (wanted.length === 0 || wanted[wanted.length - 1] !== maxReachable) {
        wanted.push(maxReachable);
      }
      highestQueuedFrame = maxReachable;
      enqueueIndices(wanted, false);
    };

    const handleFrameLoaded = (idx: number, decoded: DecodedFrame): void => {
      pendingIndexes.delete(idx);
      if (cancelled) {
        releaseDecodedFrame(decoded);
        return;
      }
      decodedFrames.set(idx, decoded);

      const curIdx = Math.max(0, Math.min(safeTotal - 1, Math.round(currentFrame)));
      if (
        idx === curIdx ||
        lastDrawnIdx === -1 ||
        Math.abs(idx - curIdx) < Math.abs(lastDrawnIdx - curIdx)
      ) {
        drawBestFrame(curIdx, true);
      }
    };

    const handleFrameError = (idx: number): void => {
      pendingIndexes.delete(idx);
    };

    const loadViaImageElement = (idx: number, url: string): void => {
      const img = new Image();
      img.decoding = "async";
      activeImages.add(img);

      img.onload = () => {
        activeImages.delete(img);
        inFlight -= 1;
        handleFrameLoaded(idx, img);
        pumpQueue();
      };
      img.onerror = () => {
        activeImages.delete(img);
        inFlight -= 1;
        handleFrameError(idx);
        pumpQueue();
      };
      img.src = url;
    };

    const loadViaImageBitmap = (idx: number, url: string): void => {
      const controller = new AbortController();
      abortControllers.add(controller);

      fetch(url, { signal: controller.signal })
        .then((res) => {
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          return res.blob();
        })
        .then((blob) => createImageBitmap(blob))
        .then((bitmap) => {
          abortControllers.delete(controller);
          inFlight -= 1;
          handleFrameLoaded(idx, bitmap);
          pumpQueue();
        })
        .catch(() => {
          abortControllers.delete(controller);
          if (cancelled) {
            inFlight -= 1;
            pendingIndexes.delete(idx);
            return;
          }
          // Seamless fallback to standard Image element if bitmap decoding fails
          loadViaImageElement(idx, url);
        });
    };

    function pumpQueue(): void {
      if (cancelled) return;
      while (inFlight < maxConcurrent && queue.length > 0) {
        const idx = queue.shift()!;
        if (decodedFrames.has(idx) || pendingIndexes.has(idx)) continue;
        pendingIndexes.add(idx);
        inFlight += 1;

        const url = getFramePath(idx);
        if (canUseImageBitmap) {
          loadViaImageBitmap(idx, url);
        } else {
          loadViaImageElement(idx, url);
        }
      }
    }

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
      preloadReachableRange();
      targetFrame = computeTargetFrame();
      scheduleTick();
    };

    const handleResize = (): void => {
      resizeCanvas();
      if (!prefersReduced) {
        preloadReachableRange();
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

    if (prefersReduced) {
      enqueueIndices([safeReducedIndex]);
    } else {
      enqueueIndices([0], true);
      preloadReachableRange();
    }

    const resizeObserver =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => {
            if (cancelled || prefersReduced) return;
            preloadReachableRange();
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

      abortControllers.forEach((c) => c.abort());
      abortControllers.clear();
      activeImages.forEach((img) => releaseDecodedFrame(img));
      activeImages.clear();
      decodedFrames.forEach((frame) => releaseDecodedFrame(frame));
      decodedFrames.clear();
      pendingIndexes.clear();
      queue.length = 0;
    };
  }, [
    useAmbientFallback,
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
      {/* Solid Backdrop + Real High-Priority Fallback Poster */}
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

      {/* Scroll-Scrubbed Pre-Decoded GPU Bitmap Canvas OR Ambient Fallback on Unscrollable Pages */}
      {useAmbientFallback && ambientVideoSrc ? (
        <video
          key={`ambient-fallback:${ambientVideoSrc}`}
          ref={attachAmbientVideoRef}
          src={ambientVideoSrc}
          poster={posterUrl}
          muted
          playsInline
          autoPlay
          loop
          preload="auto"
          aria-hidden="true"
          className="fixed inset-0 w-full h-[100dvh] object-cover z-0 pointer-events-none"
          style={{ transform: "translateZ(0)" }}
        />
      ) : (
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="fixed inset-0 w-full h-[100dvh] z-0 pointer-events-none block"
          style={{ transform: "translateZ(0)" }}
        />
      )}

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
