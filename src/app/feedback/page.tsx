"use client";

import { useState } from "react";
import { m } from "framer-motion";
import { Star, Send, Check, ArrowLeft } from "lucide-react";
import GlassBackground from "@/components/ui/GlassBackground";
import Navigation from "@/components/ui/Navigation";
import { useLanguage } from "@/lib/providers";

type FeedbackCategory = "general" | "bug" | "feature" | "design" | "other";

export default function FeedbackPage() {
  const { isRtl, t } = useLanguage();

  const [rating, setRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [category, setCategory] = useState<FeedbackCategory>("general");
  const [message, setMessage] = useState("");
  const [website, setWebsite] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async () => {
    if (rating === 0) {
      setError(t("feedback.selectRating"));
      return;
    }
    if (message.trim().length < 10) {
      setError(t("feedback.minLength"));
      return;
    }

    setIsSending(true);
    setError("");

    try {
      const response = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating, category, message: message.trim(), website }),
      });

      if (response.ok) {
        setSent(true);
        setTimeout(() => {
          setSent(false);
          setRating(0);
          setMessage("");
          setWebsite("");
          setCategory("general");
        }, 3000);
      } else {
        const data = await response.json().catch(() => ({}));
        setError(data.error || t("feedback.error"));
      }
    } catch {
      setError(t("feedback.error"));
    } finally {
      setIsSending(false);
    }
  };

  const ratingLabels = [
    t("feedback.rating.veryBad"),
    t("feedback.rating.bad"),
    t("feedback.rating.okay"),
    t("feedback.rating.good"),
    t("feedback.rating.veryGood"),
  ];

  const categories: { id: FeedbackCategory; label: string }[] = [
    { id: "general", label: isRtl ? "عام" : "General" },
    { id: "feature", label: isRtl ? "اقتراح ميزة" : "Feature" },
    { id: "bug", label: isRtl ? "إبلاغ عن خطأ" : "Bug" },
    { id: "design", label: isRtl ? "التصميم" : "Design" },
    { id: "other", label: isRtl ? "أخرى" : "Other" },
  ];

  const trimmedLength = message.trim().length;
  const isTooShort = trimmedLength > 0 && trimmedLength < 10;

  return (
    <GlassBackground>
      <div className="max-w-4xl mx-auto px-4 py-8 md:px-6 md:py-12" dir={isRtl ? "rtl" : "ltr"}>
        {/* Header */}
        <m.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-8"
        >
          <div className="flex justify-start mb-2">
            <button
              type="button"
              onClick={() => window.history.back()}
              className="flex items-center gap-1.5 min-h-[44px] px-2 theme-text-secondary hover:opacity-100 opacity-85 text-xs transition-opacity"
            >
              <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
              <span>{isRtl ? "رجوع" : "Back"}</span>
            </button>
          </div>

          <m.div
            className="inline-flex items-center justify-center w-16 h-16 rounded-3xl accent-avatar mb-4 shadow-lg"
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.2, type: "spring" }}
          >
            <Star className="w-8 h-8 text-white" />
          </m.div>
          <h1 className="text-3xl font-bold theme-text-primary mb-2">{t("feedback.title")}</h1>
          <p className="theme-text-secondary text-sm">{t("settings.feedbackDesc")}</p>
        </m.div>

        {/* Feedback Card */}
        <m.div
          className="glass rounded-3xl p-6 shadow-2xl"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
        >
          {sent ? (
            <m.div
              className="flex flex-col items-center justify-center py-12"
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
            >
              <div className="w-20 h-20 rounded-full bg-emerald-500/20 flex items-center justify-center mb-4 stat-positive">
                <Check className="w-10 h-10" />
              </div>
              <p className="theme-text-primary text-xl font-semibold">{t("feedback.thankYou")}</p>
              <p className="theme-text-secondary mt-1 text-sm">{t("feedback.received")}</p>
            </m.div>
          ) : (
            <div className="space-y-6">
              {/* Star Rating */}
              <div>
                <label className="block text-sm theme-text-secondary mb-3 font-medium">
                  {t("feedback.howLikely")}
                </label>
                <div className="flex items-center justify-center gap-1.5 sm:gap-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      onMouseEnter={() => setHoverRating(star)}
                      onMouseLeave={() => setHoverRating(0)}
                      className="p-2 sm:p-3 min-w-[44px] min-h-[44px] flex items-center justify-center transition-transform hover:scale-110"
                      aria-label={isRtl ? `تقييم ${star} من ٥` : `${star} star`}
                    >
                      <Star
                        className={`w-8 h-8 sm:w-10 sm:h-10 transition-colors ${
                          star <= (hoverRating || rating)
                            ? "fill-amber-400 text-amber-400"
                            : "theme-text-muted opacity-40"
                        }`}
                      />
                    </button>
                  ))}
                </div>
                {(hoverRating || rating) > 0 && (
                  <p className="text-center text-sm font-semibold text-amber-600 dark:text-amber-300 mt-2">
                    {ratingLabels[(hoverRating || rating) - 1]}
                  </p>
                )}
              </div>

              {/* Honeypot */}
              <input
                type="text"
                name="website"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                tabIndex={-1}
                autoComplete="off"
                aria-hidden="true"
                className="absolute -left-[9999px] h-0 w-0 overflow-hidden opacity-0"
              />

              {/* Category Picker */}
              <div>
                <label className="block text-sm theme-text-secondary mb-2 font-medium">
                  {isRtl ? "نوع الملاحظة" : "Category"}
                </label>
                <div className="flex flex-wrap gap-2">
                  {categories.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setCategory(c.id)}
                      className={`px-3 py-1.5 min-h-[36px] rounded-xl text-xs font-medium transition-colors ${
                        category === c.id
                          ? "accent-tag-active"
                          : "recessed-well theme-text-secondary"
                      }`}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Message */}
              <div>
                <div className="flex justify-between items-center mb-2">
                  <label className="block text-sm theme-text-secondary font-medium">
                    {t("feedback.feedback")}
                  </label>
                  <span className="text-xs theme-text-muted tabular-nums">
                    <bdi dir="ltr">{message.length} / 2000</bdi>{" "}
                    {isTooShort && (
                      <span className="text-amber-600 dark:text-amber-400">
                        {isRtl ? "(١٠ أحرف على الأقل)" : "(min 10 chars)"}
                      </span>
                    )}
                  </span>
                </div>
                <textarea
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder={t("feedback.placeholder")}
                  maxLength={2000}
                  className="w-full h-36 p-4 recessed-well rounded-2xl theme-text-primary placeholder:text-[var(--text-tertiary)] outline-none focus:border-[var(--accent-border)] focus:ring-2 focus:ring-[var(--accent-soft)] resize-none text-sm leading-relaxed"
                />
              </div>

              {/* Error */}
              {error && (
                <m.p
                  className="stat-negative text-xs text-center font-medium"
                  initial={{ opacity: 0, y: -5 }}
                  animate={{ opacity: 1, y: 0 }}
                >
                  {error}
                </m.p>
              )}

              {/* Submit */}
              <button
                type="button"
                onClick={handleSubmit}
                disabled={isSending || rating === 0 || trimmedLength < 10}
                className="w-full py-3.5 rounded-xl font-medium flex items-center justify-center gap-2 transition-opacity accent-gradient-btn disabled:opacity-50 disabled:cursor-not-allowed shadow-lg"
              >
                {isSending ? (
                  <m.div
                    className="w-5 h-5 border-2 border-white/40 border-t-white rounded-full animate-spin"
                  />
                ) : (
                  <Send className="w-4 h-4" />
                )}
                <span>{t("feedback.send")}</span>
              </button>
            </div>
          )}
        </m.div>
      </div>

      <Navigation />
    </GlassBackground>
  );
}
