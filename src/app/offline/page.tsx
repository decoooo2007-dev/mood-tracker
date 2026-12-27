"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { m } from "framer-motion";
import { WifiOff, RefreshCw } from "lucide-react";
import { useLanguage } from "@/lib/providers";

export default function OfflinePage() {
  const router = useRouter();
  const { isRtl, t } = useLanguage();
  const [stillOffline, setStillOffline] = useState(false);

  const handleRetry = () => {
    if (typeof window === "undefined") return;
    if (navigator.onLine) {
      setStillOffline(false);
      router.push("/");
    } else {
      setStillOffline(true);
    }
  };

  return (
    <div
      className="min-h-[100dvh] flex items-center justify-center p-4"
      style={{
        background:
          "linear-gradient(135deg, var(--bg-gradient-start), var(--bg-gradient-mid), var(--bg-gradient-end))",
      }}
      dir={isRtl ? "rtl" : "ltr"}
    >
      <m.div
        className="max-w-md w-full text-center"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        {/* Icon */}
        <m.div
          className="inline-flex items-center justify-center w-24 h-24 rounded-full accent-pill mb-6 shadow-xl"
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ delay: 0.2, type: "spring" }}
        >
          <WifiOff className="w-12 h-12" />
        </m.div>

        {/* Title */}
        <m.h1
          className="text-3xl font-bold theme-text-primary mb-3"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.3 }}
        >
          {t("offline.title")}
        </m.h1>

        {/* Description */}
        <m.p
          className="theme-text-secondary mb-6 leading-relaxed text-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.4 }}
        >
          {t("offline.subtitle")}
        </m.p>

        {/* Note Card */}
        <m.div
          className="glass rounded-2xl p-4 mb-6 text-xs theme-text-secondary"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.5 }}
        >
          {isRtl
            ? "مدخلاتك محفوظة محلياً في أمان وستتم مزامنتها تلقائياً عند اتصالك بالإنترنت."
            : "Your entries are stored safely on your device and will sync automatically when back online."}
        </m.div>

        {stillOffline && (
          <p className="text-xs font-medium stat-negative mb-4">
            {isRtl
              ? "لا يزال الاتصال مقطوعاً، يرجى المحاولة بعد عودة الإنترنت."
              : "Still offline — please try again once your connection returns."}
          </p>
        )}

        {/* Retry Button */}
        <m.button
          type="button"
          onClick={handleRetry}
          className="inline-flex items-center gap-2 px-6 py-3 min-h-[44px] accent-gradient-btn font-semibold rounded-xl hover:opacity-95 transition-opacity shadow-lg text-sm"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6 }}
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
        >
          <RefreshCw className="w-4 h-4" />
          <span>{t("offline.retry")}</span>
        </m.button>
      </m.div>
    </div>
  );
}
