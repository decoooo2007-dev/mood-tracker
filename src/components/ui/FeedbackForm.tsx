"use client";

import { useState } from "react";
import { m, AnimatePresence } from "framer-motion";
import { X, Send, Star, Check } from "lucide-react";
import { translations, Locale } from "@/lib/i18n/translations";

interface FeedbackFormProps {
  isOpen: boolean;
  onClose: () => void;
  locale: Locale;
}

export default function FeedbackForm({ isOpen, onClose, locale }: FeedbackFormProps) {
  const [rating, setRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [message, setMessage] = useState("");
  const [website, setWebsite] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  const isArabic = locale === "ar";

  const t = (key: string): string => {
    return translations[locale][key as keyof typeof translations.en] || translations.en[key as keyof typeof translations.en] || key;
  };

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
        body: JSON.stringify({ rating, message, website }),
      });

      if (response.ok) {
        setSent(true);
        setTimeout(() => {
          onClose();
          setSent(false);
          setRating(0);
          setMessage("");
          setWebsite("");
        }, 2000);
      } else {
        setError(t("feedback.error"));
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

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <m.div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />

          {/* Modal */}
          <m.div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <m.div
              className="w-full max-w-md pointer-events-auto glass-modal rounded-3xl border border-white/20 shadow-2xl overflow-hidden"
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              transition={{ type: "spring", damping: 25 }}
              dir={isArabic ? "rtl" : "ltr"}
            >
              {/* Header */}
              <div className="flex items-center justify-between p-4 border-b border-white/10">
                <h2 className="text-lg font-semibold theme-text-primary">
                  {t("feedback.title")}
                </h2>
                <button
                  type="button"
                  onClick={onClose}
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center hover:bg-white/10 rounded-xl transition-colors theme-text-secondary"
                  aria-label={t("report.close")}
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Content */}
              <div className="p-4 space-y-4">
                {sent ? (
                  <m.div
                    className="flex flex-col items-center justify-center py-8"
                    initial={{ scale: 0.8, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                  >
                    <div className="w-16 h-16 rounded-full bg-green-500/20 flex items-center justify-center mb-4">
                      <Check className="w-8 h-8 stat-positive" />
                    </div>
                    <p className="theme-text-primary font-medium">{t("feedback.thankYou")}</p>
                    <p className="theme-text-secondary text-sm mt-1">{t("feedback.received")}</p>
                  </m.div>
                ) : (
                  <>
                    {/* Rating */}
                    <div>
                      <label className={`block text-sm theme-text-secondary mb-2 ${isArabic ? "text-right" : ""}`}>
                        {t("feedback.howLikely")}
                      </label>
                      <div className={`flex items-center justify-center gap-2 ${isArabic ? "flex-row-reverse" : ""}`}>
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            key={star}
                            type="button"
                            onClick={() => setRating(star)}
                            onMouseEnter={() => setHoverRating(star)}
                            onMouseLeave={() => setHoverRating(0)}
                            className="p-2 min-w-[44px] min-h-[44px] flex items-center justify-center transition-transform hover:scale-110"
                            aria-label={isArabic ? `تقييم ${star} من ٥` : `${star} star`}
                          >
                            <Star
                              className={`w-8 h-8 transition-colors ${
                                star <= (hoverRating || rating)
                                  ? "fill-amber-400 text-amber-400"
                                  : "theme-text-muted opacity-40"
                              }`}
                            />
                          </button>
                        ))}
                      </div>
                      {(hoverRating || rating) > 0 && (
                        <p className={`text-center text-sm theme-text-primary font-medium mt-2 ${isArabic ? "text-right" : ""}`}>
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

                    {/* Message */}
                    <div>
                      <label className={`block text-sm theme-text-secondary mb-2 ${isArabic ? "text-right" : ""}`}>
                        {t("feedback.feedback")}
                      </label>
                      <textarea
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                        placeholder={t("feedback.placeholder")}
                        maxLength={2000}
                        className={`w-full h-28 p-3 recessed-well rounded-xl theme-text-primary placeholder:text-[var(--text-tertiary)] outline-none resize-none ${
                          isArabic ? "text-right" : ""
                        }`}
                      />
                      <p className={`text-xs theme-text-muted mt-1 tabular-nums ${isArabic ? "text-right" : ""}`}>
                        <bdi dir="ltr">{message.length} / 2000</bdi>
                      </p>
                    </div>

                    {/* Error */}
                    {error && (
                      <m.p
                        className="stat-negative text-sm text-center font-medium"
                        initial={{ opacity: 0, y: -10 }}
                        animate={{ opacity: 1, y: 0 }}
                      >
                        {error}
                      </m.p>
                    )}

                    {/* Submit */}
                    <button
                      type="button"
                      onClick={handleSubmit}
                      disabled={isSending}
                      className={`w-full py-3 min-h-[44px] rounded-xl font-medium flex items-center justify-center gap-2 transition-opacity ${
                        isSending
                          ? "recessed-well theme-text-muted cursor-not-allowed"
                          : "accent-gradient-btn hover:opacity-90"
                      }`}
                    >
                      {isSending ? (
                        <m.div
                          className="w-5 h-5 border-2 border-white/40 border-t-white rounded-full"
                          animate={{ rotate: 360 }}
                          transition={{ duration: 1, repeat: Infinity }}
                        />
                      ) : (
                        <Send className="w-4 h-4" />
                      )}
                      {t("feedback.send")}
                    </button>
                  </>
                )}
              </div>
            </m.div>
          </m.div>
        </>
      )}
    </AnimatePresence>
  );
}
