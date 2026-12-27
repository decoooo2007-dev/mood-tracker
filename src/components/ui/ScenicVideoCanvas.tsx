"use client";

import { useEffect, useRef } from "react";
import {
  computeScenicTargetFrameFromScroll,
  SCENIC_DEFAULT_LERP_FACTOR,
  SCENIC_PIXELS_PER_FRAME,
} from "@/lib/scenic-scenes";

export interface ScenicVideoCanvasProps {
  mode: "scrub" | "ambient";
  videoSrc: string;
  posterUrl: string;
  totalFrames: number;
  lightVeil: string;
  darkVeil: string;
  isDark: boolean;
  lightPosterBg?: string;
  darkPosterBg?: string;
  seamlessLoop?: boolean;
  pixelsPerFrame?: number;
}

const TIME_SNAP_EPSILON = 0.004;

export default function ScenicVideoCanvas({
  mode,
  videoSrc,
  posterUrl,
  totalFrames,
  lightVeil,
  darkVeil,
  isDark,
  lightPosterBg = "#e8e3d6",
  darkPosterBg = "#141813",
  seamlessLoop = true,
  pixelsPerFrame = SCENIC_PIXELS_PER_FRAME,
}: ScenicVideoCanvasProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    // Fix known React bug: explicitly set muted/defaultMuted/playsInline DOM properties
    // before play() so Chrome/Safari/Edge never silently block autoplay.
    video.defaultMuted = true;
    video.muted = true;
    video.playsInline = true;
    video.setAttribute("muted", "");
    video.setAttribute("playsinline", "");
    video.loop = mode === "ambient";

    const hasMatchMedia = typeof window.matchMedia === "function";
    const prefersReduced =
      hasMatchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReduced) {
      video.pause();
      return;
    }

    if (mode === "ambient") {
      let cancelled = false;
      const startPlayback = () => {
        if (cancelled || document.hidden) return;
        video.muted = true;
        const p = video.play();
        if (p && typeof p.catch === "function") {
          p.catch(() => {
            // Autoplay fallback retries on canplay / first user gesture
          });
        }
      };

      const handleVisibility = () => {
        if (document.hidden) {
          video.pause();
        } else {
          startPlayback();
        }
      };

      const handleGesture = () => {
        startPlayback();
      };

      startPlayback();
      video.addEventListener("loadeddata", startPlayback);
      video.addEventListener("canplay", startPlayback);
      document.addEventListener("visibilitychange", handleVisibility);
      window.addEventListener("pointerdown", handleGesture, { once: true, passive: true });
      window.addEventListener("touchstart", handleGesture, { once: true, passive: true });

      return () => {
        cancelled = true;
        video.removeEventListener("loadeddata", startPlayback);
        video.removeEventListener("canplay", startPlayback);
        document.removeEventListener("visibilitychange", handleVisibility);
        window.removeEventListener("pointerdown", handleGesture);
        window.removeEventListener("touchstart", handleGesture);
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
  }, [mode, videoSrc, totalFrames, seamlessLoop, pixelsPerFrame]);

  return (
    <>
      <div
        aria-hidden="true"
        className="fixed inset-0 w-full h-[100dvh] z-0 pointer-events-none"
        style={{ backgroundColor: isDark ? darkPosterBg : lightPosterBg }}
      >
        <video
          ref={videoRef}
          src={videoSrc}
          poster={posterUrl}
          muted
          playsInline
          autoPlay={mode === "ambient"}
          loop={mode === "ambient"}
          preload="auto"
          className="w-full h-full object-cover"
          style={{ transform: "translateZ(0)" }}
        />
      </div>

      {/* Atmosphere Veil */}
      <div
        aria-hidden="true"
        className="fixed inset-0 w-full h-[100dvh] z-[1] pointer-events-none transition-colors duration-300"
        style={{
          background: isDark ? darkVeil : lightVeil,
        }}
      />
    </>
  );
}
