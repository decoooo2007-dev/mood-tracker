"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { m, AnimatePresence } from "framer-motion";
import { BookOpen, Check, PenLine, RefreshCw } from "lucide-react";
import { useLanguage } from "@/lib/providers";
import {
  formatReflectionForNote,
  getReflectionsByCategory,
  type ReflectionCategory,
} from "@/lib/daily-reflections";

const STORAGE_KEY = "moodflow-reflection-category";

interface DailyReflectionCardProps {
  onUseInNote: (formattedText: string) => void;
}

function isValidCategory(value: string | null): value is ReflectionCategory {
  return value === "all" || value === "spiritual" || value === "everyday";
}

const CATEGORY_OPTIONS: {
  id: ReflectionCategory;
  labelEn: string;
  labelAr: string;
}[] = [
  { id: "all", labelEn: "All", labelAr: "الكل" },
  { id: "spiritual", labelEn: "Spiritual", labelAr: "سكينة إيمانية" },
  { id: "everyday", labelEn: "Everyday", labelAr: "تأمل يومي" },
];

export default function DailyReflectionCard({
  onUseInNote,
}: DailyReflectionCardProps) {
  const { locale, isRtl } = useLanguage();
  const isAr = locale === "ar";

  const [category, setCategory] = useState<ReflectionCategory>("all");
  const [index, setIndex] = useState(0);
  const [justAdded, setJustAdded] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const addedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (isValidCategory(saved)) {
        setCategory(saved);
      }
    } catch {
      // Ignore storage read errors in restricted contexts
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPrefersReducedMotion(mq.matches);
    const onChange = (event: MediaQueryListEvent) => {
      setPrefersReducedMotion(event.matches);
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    return () => {
      if (addedTimerRef.current) {
        clearTimeout(addedTimerRef.current);
      }
    };
  }, []);

  const items = useMemo(() => getReflectionsByCategory(category), [category]);
  const safeIndex = items.length > 0 ? index % items.length : 0;
  const currentItem = items[safeIndex];

  const handleCategoryChange = (next: ReflectionCategory) => {
    setCategory(next);
    setIndex(0);
    setJustAdded(false);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore storage write errors
    }
  };

  const handleNext = () => {
    if (items.length <= 1) return;
    setIndex((prev) => (prev + 1) % items.length);
    setJustAdded(false);
  };

  const handleUseInNote = () => {
    if (!currentItem) return;
    const formatted = formatReflectionForNote(currentItem, locale);
    onUseInNote(formatted);
    setJustAdded(true);
    if (addedTimerRef.current) {
      clearTimeout(addedTimerRef.current);
    }
    addedTimerRef.current = setTimeout(() => {
      setJustAdded(false);
    }, 1800);
  };

  if (!currentItem) return null;

  return (
    <m.section
      aria-labelledby="daily-reflection-heading"
      dir={isRtl ? "rtl" : "ltr"}
      initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: prefersReducedMotion ? 0 : 0.22, delay: prefersReducedMotion ? 0 : 0.08 }}
      className="glass relative overflow-hidden rounded-[2rem] p-5 md:p-6 mb-6 shadow-md"
    >
      {/* Subtle courtyard arch watermark */}
      <svg
        viewBox="0 0 160 160"
        fill="none"
        aria-hidden="true"
        className="pointer-events-none absolute -end-3 -bottom-4 w-36 h-36 opacity-[0.07]"
        style={{ color: "var(--accent-solid)" }}
      >
        <path
          d="M20 156V82C20 58 40 44 52 38C60 24 72 14 80 10C88 14 100 24 108 38C120 44 140 58 140 82V156"
          stroke="currentColor"
          strokeWidth="2"
        />
        <path
          d="M36 156V88C36 70 50 58 60 52C66 40 74 32 80 28C86 32 94 40 100 52C110 58 124 70 124 88V156"
          stroke="currentColor"
          strokeWidth="1.2"
        />
      </svg>

      {/* Header row: title + category segmented pills */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2">
          <BookOpen
            className="w-4 h-4 flex-shrink-0"
            style={{ color: "var(--accent-solid)" }}
            aria-hidden="true"
          />
          <h2
            id="daily-reflection-heading"
            className="text-sm font-semibold theme-text-primary"
          >
            {isAr ? "تأمل اليوم" : "Today's Reflection"}
          </h2>
        </div>

        <div
          role="group"
          aria-label={isAr ? "تصفية التأملات" : "Filter reflections"}
          className="inline-flex items-center gap-0.5 rounded-full recessed-well p-0.5 max-w-full overflow-x-auto no-scrollbar"
        >
          {CATEGORY_OPTIONS.map((opt) => {
            const active = category === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={active}
                onClick={() => handleCategoryChange(opt.id)}
                className={`min-h-[36px] px-3 rounded-full text-xs font-semibold whitespace-nowrap transition-[color,background-color,transform] duration-150 active:scale-[0.97] ${
                  active
                    ? "accent-gradient-btn"
                    : "theme-text-secondary hover:opacity-90"
                }`}
              >
                {isAr ? opt.labelAr : opt.labelEn}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main quote or reflection display */}
      <div className="relative z-10 min-h-[124px] flex flex-col justify-center mb-4">
        <AnimatePresence mode="wait" initial={false}>
          <m.div
            key={`${currentItem.id}-${locale}`}
            initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.18 }}
          >
            {currentItem.kind === "quran" && (
              <div
                className="recessed-well rounded-2xl p-4 md:p-5 border"
                style={{ borderColor: "var(--accent-border)" }}
              >
                <p
                  dir="rtl"
                  lang="ar"
                  className={`font-quran text-center theme-text-primary ${
                    isAr ? "text-xl md:text-2xl" : "text-lg md:text-xl"
                  }`}
                  style={{
                    fontFamily:
                      "var(--font-quran), 'Amiri Quran', 'Traditional Arabic', serif",
                    lineHeight: 2.15,
                  }}
                >
                  <span
                    aria-hidden="true"
                    className="select-none opacity-65 me-1"
                  >
                    {"\uFD3F"}
                  </span>
                  {currentItem.textAr}
                  <span
                    aria-hidden="true"
                    className="select-none opacity-65 ms-1"
                  >
                    {"\uFD3E"}
                  </span>
                </p>

                {!isAr && (
                  <p
                    dir="ltr"
                    lang="en"
                    className="mt-3 pt-3 border-t border-white/10 text-sm theme-text-secondary leading-relaxed text-center"
                  >
                    {currentItem.textEn}
                  </p>
                )}

                <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                  <span className="accent-pill rounded-full px-3 py-1 text-[11px] font-medium">
                    {isAr ? currentItem.sourceAr : currentItem.sourceEn}
                  </span>
                </div>
              </div>
            )}

            {currentItem.kind === "hadith" && (
              <div className="recessed-well rounded-2xl p-4 md:p-5">
                {isAr ? (
                  <p
                    dir="rtl"
                    lang="ar"
                    className="text-base md:text-lg leading-loose theme-text-primary text-center"
                    style={{
                      fontFamily:
                        "var(--font-alexandria), var(--font-readex), serif",
                    }}
                  >
                    <span aria-hidden="true" className="opacity-65 me-1">
                      «
                    </span>
                    {currentItem.textAr}
                    <span aria-hidden="true" className="opacity-65 ms-1">
                      »
                    </span>
                  </p>
                ) : (
                  <p
                    dir="ltr"
                    lang="en"
                    className="text-sm md:text-base leading-loose theme-text-primary text-center"
                    style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}
                  >
                    “{currentItem.textEn}”
                  </p>
                )}

                <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                  <span className="accent-pill rounded-full px-3 py-1 text-[11px] font-medium">
                    {isAr ? currentItem.sourceAr : currentItem.sourceEn}
                  </span>
                  {(currentItem.hadithGradeAr || currentItem.hadithGradeEn) && (
                    <span className="glass-strong rounded-full px-3 py-1 text-[11px] font-medium theme-text-secondary">
                      {isAr
                        ? currentItem.hadithGradeAr
                        : currentItem.hadithGradeEn}
                    </span>
                  )}
                </div>
              </div>
            )}

            {currentItem.kind === "everyday" && (
              <div className="px-1 py-2">
                <p className="text-lg md:text-xl font-medium leading-relaxed theme-text-primary text-start">
                  {isAr ? currentItem.textAr : currentItem.textEn}
                </p>
                <p className="mt-2 text-[11px] font-medium theme-text-muted text-start">
                  {isAr ? currentItem.sourceAr : currentItem.sourceEn}
                </p>
              </div>
            )}
          </m.div>
        </AnimatePresence>
      </div>

      {/* Footer actions */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2.5 pt-3 border-t border-white/10">
        <span className="text-xs font-medium theme-text-muted tabular-nums">
          <bdi dir="ltr">
            {safeIndex + 1} / {items.length}
          </bdi>
        </span>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleNext}
            aria-label={isAr ? "عرض تأمل آخر" : "Show another reflection"}
            className="min-h-[44px] px-4 rounded-full recessed-well theme-text-primary text-xs font-semibold inline-flex items-center gap-1.5 transition-[color,background-color,opacity,transform] duration-150 active:scale-[0.97] hover:opacity-90"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isAr ? "تأمل آخر" : "Another"}</span>
          </button>

          <button
            type="button"
            onClick={handleUseInNote}
            aria-label={
              isAr
                ? "إضافة التأمل إلى ملاحظة اليوم"
                : "Use this reflection in today's note"
            }
            className="min-h-[44px] px-4 rounded-full accent-gradient-btn text-xs font-semibold inline-flex items-center gap-1.5 transition-[opacity,transform] duration-150 active:scale-[0.97] shadow-sm"
          >
            {justAdded ? (
              <>
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{isAr ? "تمت الإضافة" : "Added"}</span>
              </>
            ) : (
              <>
                <PenLine className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{isAr ? "أضفه للملاحظة" : "Use in note"}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </m.section>
  );
}
