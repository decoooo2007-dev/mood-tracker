"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  computeScenicTargetFrameFromScroll,
  SCENIC_DEFAULT_LERP_FACTOR,
  SCENIC_PIXELS_PER_FRAME,
} from "@/lib/scenic-scenes";

export interface ScenicVideoCanvasProps {
  mode: "scrub" | "ambient";
  videoSrc: string;
  ambientVideoSrc?: string;
  posterUrl: string;
  totalFrames: number;
  getFramePath?: (index: number) => string;
  lightVeil: string;
  darkVeil: string;
  isDark: boolean;
  lightPosterBg?: string;
  darkPosterBg?: string;
  seamlessLoop?: boolean;
  pixelsPerFrame?: number;
  contained?: boolean;
}

const TIME_SNAP_EPSILON = 0.004;
const LOOP_FPS = 24;
const LOOP_CROSSFADE_FRAMES = 16; // ~0.67s one-way tail->head dissolve
const AUTOPLAY_CHECK_DELAY_MS = 1200;
const AUTOPLAY_MIN_ADVANCE_SEC = 0.05;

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
  return eff === "slow-2g" || eff === "2g" || eff === "3g";
}

function forceMutedInlineProps(video: HTMLVideoElement, loop: boolean): void {
  video.defaultMuted = true;
  video.muted = true;
  video.playsInline = true;
  video.autoplay = loop;
  video.loop = loop;
  video.volume = 0;
  video.setAttribute("muted", "");
  video.setAttribute("playsinline", "");
  video.setAttribute("webkit-playsinline", "");
  if (loop) {
    video.setAttribute("autoplay", "");
    video.setAttribute("loop", "");
  }
}

function drawCover(
  ctx: CanvasRenderingContext2D,
  src: ImageBitmap | HTMLImageElement,
  cw: number,
  ch: number
): void {
  const iw = src instanceof HTMLImageElement ? src.naturalWidth : src.width;
  const ih = src instanceof HTMLImageElement ? src.naturalHeight : src.height;
  if (!iw || !ih || cw <= 0 || ch <= 0) return;
  const ir = iw / ih;
  const cr = cw / ch;
  let dw = cw;
  let dh = ch;
  let ox = 0;
  let oy = 0;
  if (cr > ir) {
    dh = cw / ir;
    oy = (ch - dh) * 0.5;
  } else {
    dw = ch * ir;
    ox = (cw - dw) * 0.5;
  }
  ctx.drawImage(src, ox, oy, dw, dh);
}

export default function ScenicVideoCanvas({
  mode,
  videoSrc,
  ambientVideoSrc,
  posterUrl,
  totalFrames,
  getFramePath,
  lightVeil,
  darkVeil,
  isDark,
  lightPosterBg = "#e8e3d6",
  darkPosterBg = "#141813",
  seamlessLoop = true,
  pixelsPerFrame = SCENIC_PIXELS_PER_FRAME,
  contained = false,
}: ScenicVideoCanvasProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [unscrollable, setUnscrollable] = useState(false);
  const [staticOnly, setStaticOnly] = useState(true);
  const [useCanvasLoopFallback, setUseCanvasLoopFallback] = useState(false);
  const [useCssDriftFallback, setUseCssDriftFallback] = useState(false);

  useEffect(() => {
    const hasMatchMedia = typeof window.matchMedia === "function";
    const mql = hasMatchMedia
      ? window.matchMedia("(prefers-reduced-motion: reduce)")
      : null;
    const updateStaticOnly = () => {
      setStaticOnly(Boolean(mql?.matches) || isConstrainedConnection());
    };
    updateStaticOnly();
    if (mql) {
      if (typeof mql.addEventListener === "function") {
        mql.addEventListener("change", updateStaticOnly);
      } else if (typeof mql.addListener === "function") {
        mql.addListener(updateStaticOnly);
      }
    }
    return () => {
      if (mql) {
        if (typeof mql.removeEventListener === "function") {
          mql.removeEventListener("change", updateStaticOnly);
        } else if (typeof mql.removeListener === "function") {
          mql.removeListener(updateStaticOnly);
        }
      }
    };
  }, []);

  useEffect(() => {
    if (mode !== "scrub" || !ambientVideoSrc) {
      setUnscrollable(false);
      return;
    }
    const check = () => {
      const maxScroll = Math.max(
        0,
        document.documentElement.scrollHeight - window.innerHeight
      );
      setUnscrollable(maxScroll <= 4);
    };
    check();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(check) : null;
    ro?.observe(document.documentElement);
    window.addEventListener("resize", check, { passive: true });
    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", check);
    };
  }, [mode, ambientVideoSrc]);

  const effectiveMode: "scrub" | "ambient" =
    mode === "ambient" || (unscrollable && ambientVideoSrc) ? "ambient" : "scrub";
  const effectiveSrc =
    effectiveMode === "ambient" && ambientVideoSrc ? ambientVideoSrc : videoSrc;

  // Reset fallbacks cleanly when source changes
  useEffect(() => {
    setUseCanvasLoopFallback(false);
    setUseCssDriftFallback(false);
  }, [effectiveMode, effectiveSrc]);

  const attachVideoRef = useCallback(
    (node: HTMLVideoElement | null) => {
      videoRef.current = node;
      if (!node) return;
      forceMutedInlineProps(node, effectiveMode === "ambient");
    },
    [effectiveMode]
  );

  // Autonomous zero-click canvas one-way loop ONLY if browser blocks <video>.play()
  useEffect(() => {
    if (
      staticOnly ||
      useCssDriftFallback ||
      !useCanvasLoopFallback ||
      !getFramePath ||
      totalFrames <= 1
    ) {
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) return;

    const prefersReduced =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;

    const safeTotal = Math.floor(totalFrames);
    const step = 2; // lightweight 120-frame one-way loop (~2.2 MB on Nile Canal)
    const frames = new Map<number, ImageBitmap | HTMLImageElement>();
    const abortControllers = new Set<AbortController>();
    let cancelled = false;
    let cw = 0;
    let ch = 0;
    let lastDrawKey = "";
    let floatIdx = 0;
    let prevTime = performance.now();
    let rafId = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      cw = Math.max(1, window.innerWidth);
      ch = Math.max(1, window.innerHeight);
      canvas.width = Math.round(cw * dpr);
      canvas.height = Math.round(ch * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const indices: number[] = [];
    for (let i = 0; i < safeTotal; i += step) indices.push(i);
    if (indices[indices.length - 1] !== safeTotal - 1) indices.push(safeTotal - 1);

    let cursor = 0;
    let inFlight = 0;
    const maxConc = 4;
    const pump = () => {
      while (!cancelled && inFlight < maxConc && cursor < indices.length) {
        const idx = indices[cursor++];
        inFlight += 1;
        const url = getFramePath(idx);
        const ctrl = new AbortController();
        abortControllers.add(ctrl);
        fetch(url, { signal: ctrl.signal })
          .then((r) => (r.ok ? r.blob() : Promise.reject(new Error("HTTP"))))
          .then((blob) => createImageBitmap(blob))
          .then((bmp) => {
            abortControllers.delete(ctrl);
            inFlight -= 1;
            if (cancelled) {
              bmp.close();
              return;
            }
            frames.set(idx, bmp);
            pump();
          })
          .catch(() => {
            abortControllers.delete(ctrl);
            inFlight -= 1;
            pump();
          });
      }
    };
    pump();

    const findNearest = (targetIdx: number): number => {
      let best = -1;
      let bestDist = Infinity;
      for (const key of frames.keys()) {
        const d = Math.abs(key - targetIdx);
        if (d < bestDist) {
          bestDist = d;
          best = key;
        }
      }
      return best;
    };

    const effectiveLoopLen = Math.max(1, safeTotal - LOOP_CROSSFADE_FRAMES);

    const tick = (now: number) => {
      if (cancelled) return;
      const dt = Math.min(0.1, (now - prevTime) / 1000);
      prevTime = now;
      if (!document.hidden && frames.size > 0) {
        // Strictly one-way forward loop with seamless tail->head alpha dissolve
        floatIdx = (floatIdx + dt * LOOP_FPS) % effectiveLoopLen;
        const primaryRaw = LOOP_CROSSFADE_FRAMES + floatIdx;
        const primarySnapped = Math.min(
          safeTotal - 1,
          Math.max(0, Math.round(primaryRaw / step) * step)
        );
        const tailStart = effectiveLoopLen - LOOP_CROSSFADE_FRAMES;
        const inFade = floatIdx >= tailStart && LOOP_CROSSFADE_FRAMES > 0;
        const alpha = inFade
          ? Math.max(0, Math.min(1, (floatIdx - tailStart) / LOOP_CROSSFADE_FRAMES))
          : 0;
        const blendTarget = inFade
          ? Math.min(
              safeTotal - 1,
              Math.max(0, Math.round((floatIdx - tailStart) / step) * step)
            )
          : -1;
        const drawKey = inFade
          ? `${primarySnapped}:${blendTarget}:${Math.round(alpha * 20)}`
          : `${primarySnapped}`;
        if (drawKey !== lastDrawKey) {
          const baseIdx = findNearest(primarySnapped);
          if (baseIdx !== -1) {
            ctx.globalAlpha = 1;
            drawCover(ctx, frames.get(baseIdx)!, cw, ch);
            if (inFade && alpha > 0.02 && blendTarget !== -1) {
              const overIdx = findNearest(blendTarget);
              if (overIdx !== -1) {
                ctx.globalAlpha = alpha;
                drawCover(ctx, frames.get(overIdx)!, cw, ch);
                ctx.globalAlpha = 1;
              }
            }
            lastDrawKey = drawKey;
          }
        }
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    window.addEventListener("resize", resize, { passive: true });

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      abortControllers.forEach((c) => c.abort());
      abortControllers.clear();
      frames.forEach((f) => {
        if (typeof ImageBitmap !== "undefined" && f instanceof ImageBitmap) {
          try {
            f.close();
          } catch {
            // ignore
          }
        }
      });
      frames.clear();
    };
  }, [
    staticOnly,
    useCssDriftFallback,
    useCanvasLoopFallback,
    getFramePath,
    totalFrames,
  ]);

  useEffect(() => {
    if (staticOnly || useCssDriftFallback || useCanvasLoopFallback) return;
    const video = videoRef.current;
    if (!video) return;

    forceMutedInlineProps(video, effectiveMode === "ambient");

    const hasMatchMedia = typeof window.matchMedia === "function";
    const prefersReduced =
      hasMatchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReduced) {
      video.pause();
      return;
    }

    if (effectiveMode === "ambient") {
      let cancelled = false;
      let startedMoving = false;
      let watchdog: ReturnType<typeof setTimeout> | null = null;
      const initialTime = video.currentTime;

      const clearWatchdog = () => {
        if (watchdog !== null) {
          clearTimeout(watchdog);
          watchdog = null;
        }
      };

      const triggerFallback = () => {
        if (cancelled || startedMoving || !getFramePath) return;
        clearWatchdog();
        setUseCanvasLoopFallback(true);
      };

      const markPlaying = () => {
        if (video.currentTime > initialTime + AUTOPLAY_MIN_ADVANCE_SEC) {
          startedMoving = true;
          clearWatchdog();
        }
      };

      const handleMediaError = () => {
        triggerFallback();
      };

      const startPlayback = () => {
        if (cancelled || document.hidden) return;
        forceMutedInlineProps(video, true);
        if (video.currentTime > initialTime + AUTOPLAY_MIN_ADVANCE_SEC) {
          startedMoving = true;
          clearWatchdog();
          return;
        }
        const p = video.play();
        if (p && typeof p.catch === "function") {
          p.catch((err: unknown) => {
            const errName =
              err && typeof err === "object" && "name" in err
                ? String((err as { name?: unknown }).name)
                : "";
            // Fast palette switches abort pending play() promises — never fall back on AbortError
            if (errName === "AbortError") {
              return;
            }
            const isCoarsePointer =
              hasMatchMedia && window.matchMedia("(pointer: coarse)").matches;
            if (errName === "NotAllowedError" && isCoarsePointer) {
              // Mobile / iOS Low Power Mode: low-amplitude CSS drift over poster instead of WebP frame loop
              if (!cancelled && !startedMoving) {
                clearWatchdog();
                setUseCssDriftFallback(true);
              }
              return;
            }
            // Desktop pointer: fine or genuine decode/media error -> switch to one-way canvas loop
            triggerFallback();
          });
        }
      };

      const armWatchdog = () => {
        if (cancelled || document.hidden || startedMoving || watchdog !== null) {
          return;
        }
        watchdog = setTimeout(() => {
          watchdog = null;
          if (cancelled || document.hidden) return;
          if (
            !startedMoving &&
            video.currentTime <= initialTime + AUTOPLAY_MIN_ADVANCE_SEC
          ) {
            triggerFallback();
          }
        }, AUTOPLAY_CHECK_DELAY_MS);
      };

      const handleVisibility = () => {
        if (document.hidden) {
          clearWatchdog();
          video.pause();
        } else {
          if (video.readyState === 0) {
            video.load();
          }
          startPlayback();
          armWatchdog();
        }
      };

      if (!document.hidden) {
        if (video.readyState === 0) {
          video.load();
        }
        startPlayback();
        armWatchdog();
      }
      video.addEventListener("loadedmetadata", startPlayback);
      video.addEventListener("loadeddata", startPlayback);
      video.addEventListener("canplay", startPlayback);
      video.addEventListener("timeupdate", markPlaying);
      video.addEventListener("error", handleMediaError);
      document.addEventListener("visibilitychange", handleVisibility);

      return () => {
        cancelled = true;
        clearWatchdog();
        video.removeEventListener("loadedmetadata", startPlayback);
        video.removeEventListener("loadeddata", startPlayback);
        video.removeEventListener("canplay", startPlayback);
        video.removeEventListener("timeupdate", markPlaying);
        video.removeEventListener("error", handleMediaError);
        document.removeEventListener("visibilitychange", handleVisibility);
        video.pause();
      };
    }

    // Mode: "scrub" — All-Intra (-g 1) dense-keyframe MP4 scroll scrubbing
    video.pause();
    let cancelled = false;
    let rafId = 0;
    let currentTime = 0;
    let targetTime = 0;
    let isSeeking = false;

    const safeTotal = Math.max(1, Math.floor(totalFrames));

    const computeTargetTime = (): number => {
      const duration = video.duration;
      if (!Number.isFinite(duration) || duration <= 0) return 0;
      const maxScroll = Math.max(
        0,
        document.documentElement.scrollHeight - window.innerHeight
      );
      if (maxScroll <= 0) return 0;
      const scrollY = window.scrollY || window.pageYOffset || 0;
      const frame = computeScenicTargetFrameFromScroll(
        scrollY,
        maxScroll,
        safeTotal,
        {
          seamlessLoop,
          pixelsPerFrame,
        }
      );
      const ratio = safeTotal > 1 ? frame / (safeTotal - 1) : 0;
      return Math.max(0, Math.min(duration - 0.01, ratio * duration));
    };

    const tick = (): void => {
      rafId = 0;
      if (cancelled || document.hidden) return;
      if (video.readyState < 2 || !Number.isFinite(video.duration)) {
        return;
      }

      const diff = targetTime - currentTime;
      if (Math.abs(diff) <= TIME_SNAP_EPSILON) {
        currentTime = targetTime;
      } else {
        currentTime += diff * SCENIC_DEFAULT_LERP_FACTOR;
      }

      if (!isSeeking && Math.abs(video.currentTime - currentTime) > TIME_SNAP_EPSILON) {
        isSeeking = true;
        try {
          video.currentTime = currentTime;
        } catch {
          isSeeking = false;
        }
      }

      if (Math.abs(targetTime - currentTime) > TIME_SNAP_EPSILON) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const scheduleTick = (): void => {
      if (cancelled || document.hidden || rafId) return;
      rafId = requestAnimationFrame(tick);
    };

    const handleSeeked = () => {
      isSeeking = false;
      if (Math.abs(targetTime - currentTime) > TIME_SNAP_EPSILON) {
        scheduleTick();
      }
    };

    const handleLoadedData = () => {
      targetTime = computeTargetTime();
      currentTime = targetTime;
      if (Math.abs(video.currentTime - currentTime) > TIME_SNAP_EPSILON) {
        try {
          video.currentTime = currentTime;
        } catch {
          // Ignore seek errors prior to full decode
        }
      }
    };

    const handleScroll = () => {
      targetTime = computeTargetTime();
      scheduleTick();
    };

    const handleResize = () => {
      targetTime = computeTargetTime();
      scheduleTick();
    };

    video.addEventListener("seeked", handleSeeked);
    video.addEventListener("loadeddata", handleLoadedData);
    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("resize", handleResize, { passive: true });

    if (video.readyState >= 2) {
      handleLoadedData();
    }

    return () => {
      cancelled = true;
      if (rafId) cancelAnimationFrame(rafId);
      video.removeEventListener("seeked", handleSeeked);
      video.removeEventListener("loadeddata", handleLoadedData);
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("resize", handleResize);
    };
  }, [
    staticOnly,
    useCssDriftFallback,
    useCanvasLoopFallback,
    effectiveMode,
    effectiveSrc,
    totalFrames,
    getFramePath,
    seamlessLoop,
    pixelsPerFrame,
  ]);

  const layerPosClass = contained
    ? "absolute inset-0 w-full h-full"
    : "fixed inset-0 w-full h-[100svh]";

  return (
    <>
      <div
        aria-hidden="true"
        className={`${layerPosClass} z-0 pointer-events-none overflow-hidden`}
        style={{ backgroundColor: isDark ? darkPosterBg : lightPosterBg }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={posterUrl}
          alt=""
          aria-hidden="true"
          decoding="async"
          fetchPriority="high"
          className={`absolute inset-0 w-full h-full object-cover${
            !staticOnly && useCssDriftFallback ? " mf-poster-drift" : ""
          }`}
        />
        {staticOnly || useCssDriftFallback ? null : useCanvasLoopFallback ? (
          <canvas
            ref={canvasRef}
            data-scenic-engine="canvas-loop-fallback"
            className="absolute inset-0 w-full h-full block"
            style={{ transform: "translateZ(0)" }}
          />
        ) : (
          <video
            key={`${effectiveMode}:${effectiveSrc}`}
            ref={attachVideoRef}
            data-scenic-engine={`video-${effectiveMode}`}
            src={effectiveSrc}
            poster={posterUrl}
            muted
            playsInline
            autoPlay={effectiveMode === "ambient"}
            loop={effectiveMode === "ambient"}
            preload="auto"
            className="absolute inset-0 w-full h-full object-cover"
            style={{ transform: "translateZ(0)" }}
          />
        )}
      </div>

      {/* Atmosphere Veil */}
      <div
        aria-hidden="true"
        className={`${layerPosClass} z-[1] pointer-events-none transition-colors duration-300`}
        style={{
          background: isDark ? darkVeil : lightVeil,
        }}
      />
    </>
  );
}
