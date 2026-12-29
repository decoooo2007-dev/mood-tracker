"use client";

import { useEffect, useState } from "react";
import { DEFAULT_PALETTE_ID, getStoredAppearance } from "@/lib/theme";
import ScenicFrameCanvas from "@/components/ui/ScenicFrameCanvas";
import ScenicVideoCanvas from "@/components/ui/ScenicVideoCanvas";
import { getScenicSceneByPaletteId, SCENIC_SCENES } from "@/lib/scenic-scenes";

interface GlassBackgroundProps {
  children: React.ReactNode;
  hideNavPadding?: boolean;
}

interface BackgroundAppearance {
  paletteId: number;
  isDark: boolean;
}

export default function GlassBackground({
  children,
  hideNavPadding = false,
}: GlassBackgroundProps) {
  const [appearance, setAppearance] = useState<BackgroundAppearance | null>(null);

  useEffect(() => {
    const syncAppearance = () => {
      const next = getStoredAppearance();
      const isDark = next.theme === "dark";
      setAppearance((prev) =>
        prev && prev.paletteId === next.paletteId && prev.isDark === isDark
          ? prev
          : { paletteId: next.paletteId, isDark }
      );
    };

    syncAppearance();

    window.addEventListener("moodflow-appearance-change", syncAppearance);
    window.addEventListener("storage", syncAppearance);
    return () => {
      window.removeEventListener("moodflow-appearance-change", syncAppearance);
      window.removeEventListener("storage", syncAppearance);
    };
  }, []);

  const activeScene = appearance
    ? getScenicSceneByPaletteId(appearance.paletteId)
    : null;
  const defaultScene = SCENIC_SCENES[DEFAULT_PALETTE_ID];
  const isScenic = appearance === null || activeScene !== null;

  // Desktop Crystal Pearl spotlight (disabled for scenic frame canvases to save CPU)
  useEffect(() => {
    if (
      isScenic ||
      typeof window === "undefined" ||
      typeof window.matchMedia !== "function" ||
      !window.matchMedia("(pointer: fine)").matches
    ) {
      return;
    }

    let cachedCards: { el: HTMLElement; rect: DOMRect }[] = [];
    let rectsDirty = true;
    let rafId = 0;
    let settleTimer: ReturnType<typeof setTimeout> | null = null;
    let lastX = 0;
    let lastY = 0;

    const refreshRects = () => {
      const nodes = document.querySelectorAll<HTMLElement>(".glass");
      cachedCards = Array.from(nodes).map((el) => ({
        el,
        rect: el.getBoundingClientRect(),
      }));
      rectsDirty = false;
    };

    const markDirty = () => {
      rectsDirty = true;
    };

    const markDirtyWithAnimationSettle = () => {
      rectsDirty = true;
      if (settleTimer) clearTimeout(settleTimer);
      settleTimer = setTimeout(() => {
        rectsDirty = true;
      }, 650);
    };

    const handlePointerMove = (ev: PointerEvent) => {
      if (ev.pointerType === "touch") return;
      lastX = ev.clientX;
      lastY = ev.clientY;
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        if (rectsDirty || cachedCards.length === 0) {
          refreshRects();
        }
        for (let i = 0; i < cachedCards.length; i++) {
          const { el, rect } = cachedCards[i];
          if (!el.isConnected) {
            rectsDirty = true;
            continue;
          }
          el.style.setProperty("--mouse-x", `${lastX - rect.left}px`);
          el.style.setProperty("--mouse-y", `${lastY - rect.top}px`);
        }
      });
    };

    const observer =
      typeof MutationObserver !== "undefined"
        ? new MutationObserver(markDirtyWithAnimationSettle)
        : null;
    if (observer && document.body) {
      observer.observe(document.body, { childList: true, subtree: true });
    }

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    window.addEventListener("scroll", markDirty, { passive: true, capture: true });
    window.addEventListener("resize", markDirty, { passive: true });

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      if (settleTimer) clearTimeout(settleTimer);
      observer?.disconnect();
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("scroll", markDirty, true);
      window.removeEventListener("resize", markDirty);
    };
  }, [isScenic]);

  return (
    <div className="min-h-[100svh] w-full relative overflow-x-clip">
      {appearance === null ? (
        <>
          <div
            aria-hidden="true"
            className="fixed inset-0 w-full h-[100svh] z-0 pointer-events-none"
            style={{ backgroundColor: defaultScene.lightPosterBg }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={defaultScene.posterUrl}
              alt=""
              aria-hidden="true"
              decoding="async"
              fetchPriority="high"
              className="w-full h-full object-cover"
            />
          </div>
          <div
            aria-hidden="true"
            className="fixed inset-0 w-full h-[100svh] z-[1] pointer-events-none"
            style={{ background: defaultScene.lightVeil }}
          />
        </>
      ) : activeScene ? (
        activeScene.renderMode !== "frames" && activeScene.videoSrc ? (
          <ScenicVideoCanvas
            key={activeScene.id}
            mode={activeScene.renderMode === "video-ambient" ? "ambient" : "scrub"}
            videoSrc={activeScene.videoSrc}
            ambientVideoSrc={activeScene.ambientVideoSrc}
            posterUrl={activeScene.posterUrl}
            totalFrames={activeScene.totalFrames}
            getFramePath={activeScene.getFramePath}
            lightVeil={activeScene.lightVeil}
            darkVeil={activeScene.darkVeil}
            lightPosterBg={activeScene.lightPosterBg}
            darkPosterBg={activeScene.darkPosterBg}
            seamlessLoop={activeScene.seamlessLoop}
            isDark={appearance.isDark}
          />
        ) : (
          <ScenicFrameCanvas
            key={activeScene.id}
            totalFrames={activeScene.totalFrames}
            reducedFrameIndex={activeScene.reducedFrameIndex}
            posterUrl={activeScene.posterUrl}
            getFramePath={activeScene.getFramePath}
            lightVeil={activeScene.lightVeil}
            darkVeil={activeScene.darkVeil}
            lightPosterBg={activeScene.lightPosterBg}
            darkPosterBg={activeScene.darkPosterBg}
            showSkyHalo={activeScene.showSkyHalo}
            pingPong={activeScene.pingPong}
            seamlessLoop={activeScene.seamlessLoop}
            ambientVideoSrc={activeScene.ambientVideoSrc}
            isDark={appearance.isDark}
          />
        )
      ) : (
        <div className="fixed inset-0 overflow-hidden pointer-events-none z-0">
          <div
            className="absolute inset-0 transition-colors duration-700"
            style={{
              background:
                "linear-gradient(135deg, var(--bg-gradient-start), var(--bg-gradient-mid), var(--bg-gradient-end))",
            }}
          />
          <div
            className="mf-blob-1 absolute w-[780px] h-[780px] rounded-full transition-colors duration-700"
            style={{
              background: "radial-gradient(circle, var(--blob-1) 0%, transparent 70%)",
              top: "-18%",
              left: "-8%",
            }}
          />
          <div
            className="mf-blob-2 absolute w-[620px] h-[620px] rounded-full transition-colors duration-700"
            style={{
              background: "radial-gradient(circle, var(--blob-2) 0%, transparent 70%)",
              bottom: "-12%",
              right: "-6%",
            }}
          />
          <div
            className="mf-blob-3 absolute w-[520px] h-[520px] rounded-full transition-colors duration-700"
            style={{
              background: "radial-gradient(circle, var(--blob-3) 0%, transparent 70%)",
              top: "42%",
              left: "42%",
            }}
          />
          {/* Floating decorative crystal particles (zero nested backdrop-blur overdraw) */}
          {[...Array(4)].map((_, i) => (
            <div
              key={i}
              className="mf-particle absolute w-3.5 h-3.5 rounded-full bg-white/15"
              style={{
                top: `${18 + i * 18}%`,
                left: `${12 + i * 21}%`,
                animationDuration: `${3.8 + i * 0.7}s`,
                animationDelay: `${i * 0.45}s`,
              }}
            />
          ))}
        </div>
      )}

      {/* Content — optional bottom clearance for floating pill navigation */}
      <div className={hideNavPadding ? "relative z-10 w-full" : "relative z-10 w-full pb-24"}>
        {children}
      </div>
    </div>
  );
}
