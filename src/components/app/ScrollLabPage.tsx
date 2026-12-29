"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  m,
  useMotionTemplate,
  useScroll,
  useTransform,
  type MotionValue,
} from "framer-motion";
import {
  ArrowLeft,
  Compass,
  Feather,
  Flame,
  Heart,
  Layers,
  MoveHorizontal,
  Sparkles,
  SunMedium,
  Wind,
} from "lucide-react";
import ScenicVideoCanvas from "@/components/ui/ScenicVideoCanvas";
import { SCENIC_SCENES } from "@/lib/scenic-scenes";
import { useLanguage } from "@/lib/providers";
import { getStoredAppearance } from "@/lib/theme";

type ChoreographyMode = "stack" | "tunnel" | "mask" | "story" | "horizontal";

const NILE_SCENE = SCENIC_SCENES[12];
const NILE_AMBIENT_VIDEO = "/media/nile_canal/ambient_loop.mp4?v=oneway2";

interface ChapterItem {
  id: string;
  stepEn: string;
  stepAr: string;
  titleEn: string;
  titleAr: string;
  descEn: string;
  descAr: string;
  metric: string;
  metricLabelEn: string;
  metricLabelAr: string;
  icon: typeof Heart;
}

const CHAPTERS: ChapterItem[] = [
  {
    id: "checkin",
    stepEn: "01",
    stepAr: "٠١",
    titleEn: "Gentle Daily Check-In",
    titleAr: "تسجيل يومي هادئ",
    descEn:
      "Capture how you feel in seconds with zero visual noise, framed over the moving Nile canal.",
    descAr:
      "سجل شعورك في ثوانٍ بدون أي ضوضاء بصرية، مع خلفية هادئة تتحرك بسلاسة مستمرة.",
    metric: "+19%",
    metricLabelEn: "Consistency",
    metricLabelAr: "الانتظام",
    icon: Heart,
  },
  {
    id: "breath",
    stepEn: "02",
    stepAr: "٠٢",
    titleEn: "Grounded Breathing Pace",
    titleAr: "إيقاع تنفس متوازن",
    descEn:
      "Soft atmospheric pacing mirrors calm water ripples so every transition lowers cognitive load.",
    descAr:
      "إيقاع الحركة الهادئ يحاكي انسياب الماء لتخفيف التوتر وجعل التنقل مريحًا للعين.",
    metric: "4-4-6",
    metricLabelEn: "Breath Rhythm",
    metricLabelAr: "إيقاع التنفس",
    icon: Wind,
  },
  {
    id: "streak",
    stepEn: "03",
    stepAr: "٠٣",
    titleEn: "Quiet Momentum Streak",
    titleAr: "سلسلة استمرارية هادئة",
    descEn:
      "Track steady habits with honest weekly context instead of harsh pressure or loud badges.",
    descAr:
      "تابع عاداتك الأسبوعية بوضوح وهدوء بعيدًا عن الضغط أو الإشعارات المزعجة.",
    metric: "14d",
    metricLabelEn: "Calm Streak",
    metricLabelAr: "أيام متواصلة",
    icon: Flame,
  },
  {
    id: "reflection",
    stepEn: "04",
    stepAr: "٠٤",
    titleEn: "Private Journal Sanctuary",
    titleAr: "مساحة تدوين خاصة",
    descEn:
      "End-to-end encrypted notes rest cleanly on translucent frosted surfaces tuned for Nile tones.",
    descAr:
      "ملاحظاتك الخاصة مشفرة بالكامل وتظهر فوق أسطح زجاجية هادئة متناغمة مع ألوان المشهد.",
    metric: "E2EE",
    metricLabelEn: "Local Vault",
    metricLabelAr: "تشفير محلي",
    icon: Feather,
  },
  {
    id: "insights",
    stepEn: "05",
    stepAr: "٠٥",
    titleEn: "Clarity Over Time",
    titleAr: "وضوح الرؤية عبر الوقت",
    descEn:
      "Spot restorative patterns across mornings, weekends, and seasons with gentle comparative views.",
    descAr:
      "اكتشف الأنماط التي تمنحك السكينة عبر الأيام والمواسم من خلال قراءات هادئة وواضحة.",
    metric: "-8%",
    metricLabelEn: "Stress Signals",
    metricLabelAr: "مؤشرات التوتر",
    icon: SunMedium,
  },
];

interface ModeTab {
  id: ChoreographyMode;
  labelEn: string;
  labelAr: string;
  sourceEn: string;
  sourceAr: string;
  icon: typeof Layers;
}

const MODE_TABS: ModeTab[] = [
  {
    id: "stack",
    labelEn: "Sticky Stack",
    labelAr: "تكدس البطاقات",
    sourceEn: "motion.dev / Olivier Larose",
    sourceAr: "نمط التكدس الثابت",
    icon: Layers,
  },
  {
    id: "tunnel",
    labelEn: "Depth Tunnel",
    labelAr: "نفق العمق",
    sourceEn: "Sticky Z-Plane Scale",
    sourceAr: "نمط العمق متعدد الطبقات",
    icon: Compass,
  },
  {
    id: "mask",
    labelEn: "Arch Reveal",
    labelAr: "بوابة القوس",
    sourceEn: "Bramus clip-path Portal",
    sourceAr: "نمط كشف القوس المتدرج",
    icon: Sparkles,
  },
  {
    id: "story",
    labelEn: "CSS Scroll Story",
    labelAr: "قصة بالتمرير الأصلي",
    sourceEn: "animation-timeline: view()",
    sourceAr: "نمط الجدول الزمني للتمرير",
    icon: Feather,
  },
  {
    id: "horizontal",
    labelEn: "Horizontal Track",
    labelAr: "مسار أفقي",
    sourceEn: "motion.dev Sticky X-Track",
    sourceAr: "نمط الشريط الأفقي الثابت",
    icon: MoveHorizontal,
  },
];

function getGlassStyle(isDark: boolean): React.CSSProperties {
  return isDark
    ? {
        background: "rgba(15, 23, 22, 0.80)",
        border: "1px solid rgba(223, 236, 233, 0.18)",
        boxShadow: "0 24px 60px -20px rgba(0, 0, 0, 0.55)",
        backdropFilter: "blur(6px) saturate(1.14)",
        WebkitBackdropFilter: "blur(6px) saturate(1.14)",
      }
    : {
        background: "rgba(252, 254, 252, 0.88)",
        border: "1px solid rgba(255, 255, 255, 0.94)",
        boxShadow:
          "0 22px 54px -22px rgba(22, 45, 42, 0.18), 0 4px 14px -4px rgba(22, 45, 42, 0.08)",
        backdropFilter: "blur(6px) saturate(1.14)",
        WebkitBackdropFilter: "blur(6px) saturate(1.14)",
      };
}

function getPillStyle(isDark: boolean): React.CSSProperties {
  return isDark
    ? {
        background: "rgba(45, 160, 152, 0.22)",
        border: "1px solid rgba(120, 212, 204, 0.36)",
        color: "#dfece9",
      }
    : {
        background: "rgba(29, 111, 106, 0.12)",
        border: "1px solid rgba(29, 111, 106, 0.26)",
        color: "#164e4a",
      };
}

function StackCard({
  item,
  index,
  total,
  progress,
  isRtl,
  isDark,
}: {
  item: ChapterItem;
  index: number;
  total: number;
  progress: MotionValue<number>;
  isRtl: boolean;
  isDark: boolean;
}) {
  const targetScale = 1 - (total - 1 - index) * 0.045;
  const start = index / total;
  const scale = useTransform(progress, [start, 1], [1, targetScale]);
  const dimOpacity = useTransform(
    progress,
    [start, Math.min(1, start + 0.32)],
    [0, Math.min(0.28, (total - 1 - index) * 0.06)]
  );
  const Icon = item.icon;
  const topOffset = 98 + index * 22;

  return (
    <div
      className="h-[72dvh] flex items-start justify-center sticky"
      style={{ top: `${topOffset}px` }}
    >
      <m.article
        style={{
          ...getGlassStyle(isDark),
          scale,
          transformOrigin: "top center",
        }}
        className="relative w-full max-w-2xl rounded-[28px] p-6 md:p-8 overflow-hidden"
      >
        <m.div
          aria-hidden="true"
          style={{ opacity: dimOpacity }}
          className="absolute inset-0 bg-[#0b1514] pointer-events-none"
        />
        <div className="relative z-10 flex items-center justify-between gap-4 mb-5">
          <div className="flex items-center gap-3">
            <span
              className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
              style={getPillStyle(isDark)}
            >
              <Icon className="w-5 h-5" />
            </span>
            <span
              className="text-xs font-bold px-3 py-1 rounded-full"
              style={getPillStyle(isDark)}
            >
              {isRtl ? item.stepAr : item.stepEn}
            </span>
          </div>
          <div className="text-end">
            <span
              dir="ltr"
              className="block text-2xl font-bold tracking-tight"
              style={{ color: isDark ? "#7dd3c8" : "#1d6f6a" }}
            >
              <bdi dir="ltr">{item.metric}</bdi>
            </span>
            <span
              className="text-[11px] font-medium"
              style={{ color: isDark ? "rgba(223,236,233,0.72)" : "#48615d" }}
            >
              {isRtl ? item.metricLabelAr : item.metricLabelEn}
            </span>
          </div>
        </div>
        <h3
          className="relative z-10 text-2xl md:text-3xl font-bold mb-2.5"
          style={{ color: isDark ? "#f4faf8" : "#162d2a" }}
        >
          {isRtl ? item.titleAr : item.titleEn}
        </h3>
        <p
          className="relative z-10 text-sm md:text-base leading-relaxed"
          style={{ color: isDark ? "rgba(223,236,233,0.82)" : "#39524e" }}
        >
          {isRtl ? item.descAr : item.descEn}
        </p>
      </m.article>
    </div>
  );
}

function StickyStackMode({
  isRtl,
  isDark,
}: {
  isRtl: boolean;
  isDark: boolean;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start start", "end end"],
  });
  const bgScale = useTransform(scrollYProgress, [0, 1], [1.0, 1.12]);

  return (
    <section ref={containerRef} className="relative overflow-x-clip">
      <div className="fixed inset-0 z-0 overflow-hidden pointer-events-none">
        <m.div style={{ scale: bgScale }} className="w-full h-full">
          <ScenicVideoCanvas
            contained
            mode="ambient"
            videoSrc={NILE_AMBIENT_VIDEO}
            posterUrl={NILE_SCENE.posterUrl}
            totalFrames={NILE_SCENE.totalFrames}
            getFramePath={NILE_SCENE.getFramePath}
            lightVeil={NILE_SCENE.lightVeil}
            darkVeil={NILE_SCENE.darkVeil}
            lightPosterBg={NILE_SCENE.lightPosterBg}
            darkPosterBg={NILE_SCENE.darkPosterBg}
            isDark={isDark}
          />
        </m.div>
      </div>

      <div className="relative z-10 max-w-4xl mx-auto px-4 pt-36 pb-20">
        <div
          className="rounded-3xl p-6 md:p-8 mb-14 text-center max-w-2xl mx-auto"
          style={getGlassStyle(isDark)}
        >
          <p
            className="text-xs font-semibold uppercase tracking-wider mb-2"
            style={{ color: isDark ? "#7dd3c8" : "#1d6f6a" }}
          >
            {isRtl ? "النمط الأول" : "Pattern 01 · Olivier Larose / motion.dev"}
          </p>
          <h1
            className="text-3xl md:text-4xl font-bold mb-3"
            style={{ color: isDark ? "#f4faf8" : "#162d2a" }}
          >
            {isRtl ? "تكدس البطاقات المتدرج" : "Sticky Stacking Cards"}
          </h1>
          <p
            className="text-sm md:text-base leading-relaxed"
            style={{ color: isDark ? "rgba(223,236,233,0.82)" : "#39524e" }}
          >
            {isRtl
              ? "مرر للأسفل لترى كيف تصغر كل بطاقة وتستقر بهدوء خلف البطاقة التالية مع تقريب لطيف للمشهد."
              : "Scroll down as each card gently scales back and tucks beneath the next while the Nile scene drifts closer."}
          </p>
        </div>

        <div className="relative">
          {CHAPTERS.map((item, i) => (
            <StackCard
              key={item.id}
              item={item}
              index={i}
              total={CHAPTERS.length}
              progress={scrollYProgress}
              isRtl={isRtl}
              isDark={isDark}
            />
          ))}
        </div>
        <div className="h-[24dvh]" />
      </div>
    </section>
  );
}

function DepthTunnelMode({
  isRtl,
  isDark,
}: {
  isRtl: boolean;
  isDark: boolean;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: trackRef,
    offset: ["start start", "end end"],
  });

  const bgScale = useTransform(scrollYProgress, [0, 1], [1.0, 1.16]);
  const archScale = useTransform(scrollYProgress, [0, 0.72, 1], [1.0, 2.35, 2.8]);
  const archOpacity = useTransform(scrollYProgress, [0, 0.65, 0.9], [0.95, 0.4, 0]);

  const card0Opacity = useTransform(scrollYProgress, [0, 0.08, 0.28, 0.38], [1, 1, 1, 0]);
  const card0Scale = useTransform(scrollYProgress, [0, 0.38], [1, 1.18]);

  const card1Opacity = useTransform(scrollYProgress, [0.3, 0.44, 0.62, 0.72], [0, 1, 1, 0]);
  const card1Scale = useTransform(scrollYProgress, [0.3, 0.52, 0.72], [0.82, 1, 1.18]);

  const card2Opacity = useTransform(scrollYProgress, [0.64, 0.78, 0.96, 1], [0, 1, 1, 1]);
  const card2Scale = useTransform(scrollYProgress, [0.64, 0.84, 1], [0.82, 1, 1.04]);

  const tunnelCards = [
    { item: CHAPTERS[0], opacity: card0Opacity, scale: card0Scale },
    { item: CHAPTERS[2], opacity: card1Opacity, scale: card1Scale },
    { item: CHAPTERS[4], opacity: card2Opacity, scale: card2Scale },
  ];

  const railWidth = useTransform(scrollYProgress, [0, 1], ["0%", "100%"]);

  return (
    <section ref={trackRef} className="relative h-[300dvh]">
      <div className="sticky top-0 h-[100dvh] w-full overflow-hidden">
        <m.div style={{ scale: bgScale }} className="absolute inset-0">
          <ScenicVideoCanvas
            contained
            mode="ambient"
            videoSrc={NILE_AMBIENT_VIDEO}
            posterUrl={NILE_SCENE.posterUrl}
            totalFrames={NILE_SCENE.totalFrames}
            getFramePath={NILE_SCENE.getFramePath}
            lightVeil={NILE_SCENE.lightVeil}
            darkVeil={NILE_SCENE.darkVeil}
            lightPosterBg={NILE_SCENE.lightPosterBg}
            darkPosterBg={NILE_SCENE.darkPosterBg}
            isDark={isDark}
          />
        </m.div>

        {/* Symmetrical Architectural Arch Expanding Past Camera */}
        <m.div
          aria-hidden="true"
          style={{ scale: archScale, opacity: archOpacity }}
          className="absolute inset-0 flex items-center justify-center pointer-events-none z-[2]"
        >
          <div
            className="w-[min(78vw,460px)] h-[min(68dvh,540px)] rounded-t-[240px] rounded-b-[28px]"
            style={{
              border: isDark
                ? "18px solid rgba(15, 23, 22, 0.56)"
                : "18px solid rgba(252, 254, 252, 0.62)",
              boxShadow: isDark
                ? "inset 0 0 0 1px rgba(125,211,200,0.35), 0 0 0 100vmax rgba(12,20,19,0.22)"
                : "inset 0 0 0 1px rgba(29,111,106,0.30), 0 0 0 100vmax rgba(223,232,226,0.24)",
            }}
          />
        </m.div>

        {/* Sequential Z-Depth Focal Cards */}
        <div className="relative z-10 h-full flex items-center justify-center px-4 pt-24 pb-12">
          {tunnelCards.map(({ item, opacity, scale }) => {
            const Icon = item.icon;
            return (
              <m.article
                key={item.id}
                style={{ ...getGlassStyle(isDark), opacity, scale }}
                className="absolute w-[min(92vw,520px)] rounded-[28px] p-7 text-center"
              >
                <span
                  className="w-12 h-12 rounded-2xl inline-flex items-center justify-center mb-4"
                  style={getPillStyle(isDark)}
                >
                  <Icon className="w-6 h-6" />
                </span>
                <p
                  className="text-xs font-bold mb-1.5"
                  style={{ color: isDark ? "#7dd3c8" : "#1d6f6a" }}
                >
                  {isRtl ? item.stepAr : item.stepEn}
                </p>
                <h2
                  className="text-2xl md:text-3xl font-bold mb-2.5"
                  style={{ color: isDark ? "#f4faf8" : "#162d2a" }}
                >
                  {isRtl ? item.titleAr : item.titleEn}
                </h2>
                <p
                  className="text-sm md:text-base leading-relaxed mb-4"
                  style={{ color: isDark ? "rgba(223,236,233,0.82)" : "#39524e" }}
                >
                  {isRtl ? item.descAr : item.descEn}
                </p>
                <span
                  dir="ltr"
                  className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold"
                  style={getPillStyle(isDark)}
                >
                  <bdi dir="ltr">{item.metric}</bdi>
                  <span>·</span>
                  <span>{isRtl ? item.metricLabelAr : item.metricLabelEn}</span>
                </span>
              </m.article>
            );
          })}
        </div>

        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-20 w-[min(70vw,280px)] h-1.5 rounded-full overflow-hidden bg-black/15">
          <m.div
            style={{
              width: railWidth,
              background: isDark ? "#7dd3c8" : "#1d6f6a",
            }}
            className="h-full rounded-full"
          />
        </div>
      </div>
    </section>
  );
}

function MaskedArchRevealMode({
  isRtl,
  isDark,
}: {
  isRtl: boolean;
  isDark: boolean;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: trackRef,
    offset: ["start start", "end end"],
  });

  const topPct = useTransform(scrollYProgress, [0, 0.78], [16, 0]);
  const sidePct = useTransform(scrollYProgress, [0, 0.78], [22, 0]);
  const bottomPct = useTransform(scrollYProgress, [0, 0.78], [14, 0]);
  const topRad = useTransform(scrollYProgress, [0, 0.78], [220, 0]);
  const botRad = useTransform(scrollYProgress, [0, 0.78], [28, 0]);

  const clipPath = useMotionTemplate`inset(${topPct}% ${sidePct}% ${bottomPct}% ${sidePct}% round ${topRad}px ${topRad}px ${botRad}px ${botRad}px)`;
  const heroOpacity = useTransform(scrollYProgress, [0, 0.35], [1, 0]);
  const heroY = useTransform(scrollYProgress, [0, 0.35], [0, -32]);
  const footerOpacity = useTransform(scrollYProgress, [0.58, 0.85], [0, 1]);
  const footerY = useTransform(scrollYProgress, [0.58, 0.85], [32, 0]);

  return (
    <section
      ref={trackRef}
      className="relative h-[240dvh]"
      style={{
        background: isDark
          ? "linear-gradient(180deg, #0f1716 0%, #15211f 100%)"
          : "linear-gradient(180deg, #dfe8e2 0%, #eef3ef 100%)",
      }}
    >
      <div className="sticky top-0 h-[100dvh] w-full overflow-hidden">
        {/* Expanding Arch Portal containing the SINGLE live ambient Nile Canal layer */}
        <m.div
          style={{ clipPath }}
          className="absolute inset-0 will-change-[clip-path]"
        >
          <ScenicVideoCanvas
            contained
            mode="ambient"
            videoSrc={NILE_AMBIENT_VIDEO}
            posterUrl={NILE_SCENE.posterUrl}
            totalFrames={NILE_SCENE.totalFrames}
            getFramePath={NILE_SCENE.getFramePath}
            lightVeil={NILE_SCENE.lightVeil}
            darkVeil={NILE_SCENE.darkVeil}
            lightPosterBg={NILE_SCENE.lightPosterBg}
            darkPosterBg={NILE_SCENE.darkPosterBg}
            isDark={isDark}
          />
        </m.div>

        {/* Opening Prompt Above/Over Portal */}
        <m.div
          style={{ opacity: heroOpacity, y: heroY }}
          className="absolute inset-x-0 top-28 md:top-32 z-10 px-4 text-center pointer-events-none"
        >
          <span
            className="inline-flex items-center px-3.5 py-1 rounded-full text-xs font-semibold mb-3"
            style={getPillStyle(isDark)}
          >
            {isRtl ? "بوابة القوس المتدرجة" : "Bramus clip-path Arch Reveal"}
          </span>
          <h1
            className="text-3xl md:text-5xl font-bold drop-shadow-sm"
            style={{ color: isDark ? "#f4faf8" : "#162d2a" }}
          >
            {isRtl ? "افتح النافذة على النيل" : "Open the Calm Horizon"}
          </h1>
        </m.div>

        {/* Revealed Summary Card */}
        <m.div
          style={{ opacity: footerOpacity, y: footerY }}
          className="absolute inset-x-0 bottom-10 md:bottom-14 z-10 px-4 flex justify-center"
        >
          <div
            className="w-full max-w-xl rounded-[28px] p-6 md:p-7 text-center"
            style={getGlassStyle(isDark)}
          >
            <h2
              className="text-xl md:text-2xl font-bold mb-2"
              style={{ color: isDark ? "#f4faf8" : "#162d2a" }}
            >
              {isRtl ? "انكشاف كامل بسلاسة فائقة" : "Full-Bleed Calm Reveal"}
            </h2>
            <p
              className="text-sm leading-relaxed"
              style={{ color: isDark ? "rgba(223,236,233,0.82)" : "#39524e" }}
            >
              {isRtl
                ? "تم استخدام قناع واحد يتحرك مباشرة بالمعالج الرسومي لكشف فيديو النيل المتحرك تلقائيًا."
                : "A single GPU-friendly clip-path portal opens smoothly over the live, zero-click Nile Canal canvas."}
            </p>
          </div>
        </m.div>
      </div>
    </section>
  );
}

function CssScrollStoryMode({
  isRtl,
  isDark,
}: {
  isRtl: boolean;
  isDark: boolean;
}) {
  const [supportsViewTimeline, setSupportsViewTimeline] = useState(true);
  const [visibleIds, setVisibleIds] = useState<Set<string>>(() => new Set(["checkin"]));

  useEffect(() => {
    const supported =
      typeof CSS !== "undefined" &&
      typeof CSS.supports === "function" &&
      CSS.supports("animation-timeline: view()");
    setSupportsViewTimeline(supported);
    if (supported || typeof IntersectionObserver === "undefined") return;

    const nodes = document.querySelectorAll<HTMLElement>("[data-story-id]");
    const io = new IntersectionObserver(
      (entries) => {
        setVisibleIds((prev) => {
          const next = new Set(prev);
          entries.forEach((entry) => {
            const id = entry.target.getAttribute("data-story-id");
            if (id && entry.isIntersecting) next.add(id);
          });
          return next;
        });
      },
      { threshold: 0.2 }
    );
    nodes.forEach((n) => io.observe(n));
    return () => io.disconnect();
  }, []);

  return (
    <section className="relative min-h-[100dvh]">
      <ScenicVideoCanvas
        mode="ambient"
        videoSrc={NILE_AMBIENT_VIDEO}
        posterUrl={NILE_SCENE.posterUrl}
        totalFrames={NILE_SCENE.totalFrames}
        getFramePath={NILE_SCENE.getFramePath}
        lightVeil={NILE_SCENE.lightVeil}
        darkVeil={NILE_SCENE.darkVeil}
        lightPosterBg={NILE_SCENE.lightPosterBg}
        darkPosterBg={NILE_SCENE.darkPosterBg}
        isDark={isDark}
      />

      {/* Native CSS Scroll-Timeline Root Progress Bar */}
      <div
        aria-hidden="true"
        className="fixed top-0 inset-x-0 h-1 z-40 pointer-events-none bg-black/10"
      >
        <div
          className="sda-progress-bar h-full w-full"
          style={{
            background: isDark
              ? "linear-gradient(90deg, #2da098, #9ee0d8)"
              : "linear-gradient(90deg, #1d6f6a, #2b7a5b)",
          }}
        />
      </div>

      <div className="relative z-10 max-w-4xl mx-auto px-4 pt-36 pb-24 space-y-12">
        <header
          className="rounded-3xl p-6 md:p-8 text-center max-w-2xl mx-auto"
          style={getGlassStyle(isDark)}
        >
          <p
            className="text-xs font-semibold mb-2"
            style={{ color: isDark ? "#7dd3c8" : "#1d6f6a" }}
          >
            {isRtl ? "النمط الرابع" : "Pattern 04 · Native CSS scroll() & view()"}
          </p>
          <h1
            className="text-3xl md:text-4xl font-bold mb-3"
            style={{ color: isDark ? "#f4faf8" : "#162d2a" }}
          >
            {isRtl ? "قصة تفاعلية بالمتصفح مباشرة" : "Native CSS Scroll-Driven Story"}
          </h1>
          <p
            className="text-sm md:text-base leading-relaxed"
            style={{ color: isDark ? "rgba(223,236,233,0.82)" : "#39524e" }}
          >
            {isRtl
              ? "شريط التقدم العلوي وظهور البطاقات يعملان عبر قدرات المتصفح الأصلية بأقل استهلاك ممكن للمعالج."
              : "Zero-JS compositor animations powered by animation-timeline: scroll(root) and view() with an automatic IntersectionObserver fallback."}
          </p>
        </header>

        <div className="space-y-10">
          {CHAPTERS.map((item, idx) => {
            const Icon = item.icon;
            const alignClass = idx % 2 === 0 ? "md:me-auto" : "md:ms-auto";
            const fallbackVisible = visibleIds.has(item.id);
            return (
              <article
                key={item.id}
                data-story-id={item.id}
                className={`w-full md:w-[78%] ${alignClass} rounded-[28px] p-6 md:p-8 transition-opacity duration-500 ${
                  supportsViewTimeline
                    ? "sda-view-card"
                    : fallbackVisible
                    ? "opacity-100"
                    : "opacity-25"
                }`}
                style={getGlassStyle(isDark)}
              >
                <div className="flex items-center justify-between gap-4 mb-4">
                  <div className="flex items-center gap-3">
                    <span
                      className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
                      style={getPillStyle(isDark)}
                    >
                      <Icon className="w-5 h-5" />
                    </span>
                    <span
                      className="text-xs font-bold px-3 py-1 rounded-full"
                      style={getPillStyle(isDark)}
                    >
                      {isRtl ? item.stepAr : item.stepEn}
                    </span>
                  </div>
                  <span
                    dir="ltr"
                    className="text-lg font-bold"
                    style={{ color: isDark ? "#7dd3c8" : "#1d6f6a" }}
                  >
                    <bdi dir="ltr">{item.metric}</bdi>
                  </span>
                </div>
                <h2
                  className="text-2xl font-bold mb-2"
                  style={{ color: isDark ? "#f4faf8" : "#162d2a" }}
                >
                  {isRtl ? item.titleAr : item.titleEn}
                </h2>
                <p
                  className="text-sm md:text-base leading-relaxed"
                  style={{ color: isDark ? "rgba(223,236,233,0.82)" : "#39524e" }}
                >
                  {isRtl ? item.descAr : item.descEn}
                </p>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function HorizontalStickyTrackMode({
  isRtl,
  isDark,
}: {
  isRtl: boolean;
  isDark: boolean;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: trackRef,
    offset: ["start start", "end end"],
  });

  // RTL-aware horizontal travel: Arabic moves +X, English moves -X
  const trackX = useTransform(
    scrollYProgress,
    [0, 1],
    isRtl ? ["0%", "66%"] : ["0%", "-66%"]
  );
  const bgX = useTransform(
    scrollYProgress,
    [0, 1],
    isRtl ? ["-3%", "3%"] : ["3%", "-3%"]
  );
  const progressWidth = useTransform(scrollYProgress, [0, 1], ["0%", "100%"]);

  return (
    <section ref={trackRef} className="relative h-[280dvh]">
      <div className="sticky top-0 h-[100dvh] w-full overflow-hidden flex flex-col justify-center">
        {/* Slight scale buffer so X parallax never exposes edge */}
        <m.div
          style={{ x: bgX, scale: 1.08 }}
          className="absolute inset-0 pointer-events-none"
        >
          <ScenicVideoCanvas
            contained
            mode="ambient"
            videoSrc={NILE_AMBIENT_VIDEO}
            posterUrl={NILE_SCENE.posterUrl}
            totalFrames={NILE_SCENE.totalFrames}
            getFramePath={NILE_SCENE.getFramePath}
            lightVeil={NILE_SCENE.lightVeil}
            darkVeil={NILE_SCENE.darkVeil}
            lightPosterBg={NILE_SCENE.lightPosterBg}
            darkPosterBg={NILE_SCENE.darkPosterBg}
            isDark={isDark}
          />
        </m.div>

        <div className="relative z-10 px-6 md:px-12 pt-20 mb-6">
          <p
            className="text-xs font-semibold mb-1.5"
            style={{ color: isDark ? "#7dd3c8" : "#1d6f6a" }}
          >
            {isRtl ? "النمط الخامس" : "Pattern 05 · motion.dev Horizontal Sticky Track"}
          </p>
          <h1
            className="text-2xl md:text-4xl font-bold"
            style={{ color: isDark ? "#f4faf8" : "#162d2a" }}
          >
            {isRtl ? "المسار الأفقي المتزامن" : "Horizontal Scroll Gallery"}
          </h1>
        </div>

        <div className="relative z-10 w-full">
          <m.div
            style={{ x: trackX }}
            className="flex items-stretch gap-5 md:gap-7 px-6 md:px-12 w-max"
          >
            {CHAPTERS.map((item) => {
              const Icon = item.icon;
              return (
                <article
                  key={item.id}
                  style={getGlassStyle(isDark)}
                  className="w-[82vw] sm:w-[400px] md:w-[440px] shrink-0 rounded-[28px] p-6 md:p-8 flex flex-col justify-between min-h-[300px]"
                >
                  <div>
                    <div className="flex items-center justify-between gap-3 mb-5">
                      <span
                        className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
                        style={getPillStyle(isDark)}
                      >
                        <Icon className="w-5 h-5" />
                      </span>
                      <span
                        className="text-xs font-bold px-3 py-1 rounded-full"
                        style={getPillStyle(isDark)}
                      >
                        {isRtl ? item.stepAr : item.stepEn}
                      </span>
                    </div>
                    <h2
                      className="text-2xl font-bold mb-2.5"
                      style={{ color: isDark ? "#f4faf8" : "#162d2a" }}
                    >
                      {isRtl ? item.titleAr : item.titleEn}
                    </h2>
                    <p
                      className="text-sm md:text-base leading-relaxed"
                      style={{ color: isDark ? "rgba(223,236,233,0.82)" : "#39524e" }}
                    >
                      {isRtl ? item.descAr : item.descEn}
                    </p>
                  </div>
                  <div className="pt-5 mt-5 border-t border-black/10 flex items-center justify-between">
                    <span
                      className="text-xs font-medium"
                      style={{ color: isDark ? "rgba(223,236,233,0.72)" : "#48615d" }}
                    >
                      {isRtl ? item.metricLabelAr : item.metricLabelEn}
                    </span>
                    <span
                      dir="ltr"
                      className="text-xl font-bold"
                      style={{ color: isDark ? "#7dd3c8" : "#1d6f6a" }}
                    >
                      <bdi dir="ltr">{item.metric}</bdi>
                    </span>
                  </div>
                </article>
              );
            })}
          </m.div>
        </div>

        <div className="relative z-10 px-6 md:px-12 mt-8">
          <div className="w-[min(80vw,360px)] h-1.5 rounded-full overflow-hidden bg-black/15">
            <m.div
              style={{
                width: progressWidth,
                background: isDark ? "#7dd3c8" : "#1d6f6a",
              }}
              className="h-full rounded-full"
            />
          </div>
        </div>
      </div>
    </section>
  );
}

export default function ScrollLabPage() {
  const { isRtl } = useLanguage();
  const [mode, setMode] = useState<ChoreographyMode>("stack");
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    const sync = () => {
      setIsDark(getStoredAppearance().theme === "dark");
    };
    sync();
    window.addEventListener("moodflow-appearance-change", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("moodflow-appearance-change", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const handleModeChange = (nextMode: ChoreographyMode) => {
    setMode(nextMode);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "instant" });
    }
  };

  return (
    <div dir={isRtl ? "rtl" : "ltr"} className="min-h-[100dvh] w-full relative overflow-x-clip">
      {/* Floating Control Bar */}
      <header className="fixed top-3 inset-x-0 z-30 px-3 md:px-6 pointer-events-none">
        <div
          className="max-w-5xl mx-auto rounded-2xl p-2 md:px-3.5 pointer-events-auto flex flex-col gap-2"
          style={getGlassStyle(isDark)}
        >
          <div className="flex items-center justify-between gap-3">
            <Link
              href="/settings"
              className="min-h-[44px] min-w-[44px] px-2.5 rounded-xl flex items-center gap-2 text-xs font-semibold transition-opacity hover:opacity-80"
              style={{ color: isDark ? "#f4faf8" : "#162d2a" }}
            >
              <ArrowLeft className={`w-4 h-4 shrink-0 ${isRtl ? "rotate-180" : ""}`} />
              <span>{isRtl ? "الإعدادات" : "Settings"}</span>
            </Link>

            <span
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold"
              style={getPillStyle(isDark)}
            >
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              {isRtl ? "قناة النيل والنخيل" : "Nile Canal & Palms"}
            </span>
          </div>

          <nav
            aria-label={isRtl ? "أنماط التمرير" : "Scroll choreography patterns"}
            className="flex items-center gap-1.5 overflow-x-auto pb-0.5"
          >
            {MODE_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = tab.id === mode;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleModeChange(tab.id)}
                  className="min-h-[44px] px-3.5 rounded-xl flex items-center gap-2 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
                  style={
                    active
                      ? {
                          background: isDark
                            ? "linear-gradient(110deg, #259696 0%, #2b7a5b 100%)"
                            : "linear-gradient(110deg, #1d6f6a 0%, #2b7a5b 100%)",
                          color: "#ffffff",
                        }
                      : {
                          background: isDark
                            ? "rgba(255,255,255,0.06)"
                            : "rgba(22,45,42,0.06)",
                          color: isDark ? "rgba(223,236,233,0.88)" : "#284540",
                        }
                  }
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{isRtl ? tab.labelAr : tab.labelEn}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Active Choreography Mode */}
      <main key={mode}>
        {mode === "stack" && <StickyStackMode isRtl={isRtl} isDark={isDark} />}
        {mode === "tunnel" && <DepthTunnelMode isRtl={isRtl} isDark={isDark} />}
        {mode === "mask" && <MaskedArchRevealMode isRtl={isRtl} isDark={isDark} />}
        {mode === "story" && <CssScrollStoryMode isRtl={isRtl} isDark={isDark} />}
        {mode === "horizontal" && (
          <HorizontalStickyTrackMode isRtl={isRtl} isDark={isDark} />
        )}
      </main>
    </div>
  );
}
