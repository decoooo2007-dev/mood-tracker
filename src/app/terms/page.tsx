"use client";

import { m } from "framer-motion";
import { FileText, CheckCircle, AlertTriangle, Scale, ArrowLeft } from "lucide-react";
import GlassBackground from "@/components/ui/GlassBackground";
import Navigation from "@/components/ui/Navigation";
import { useLanguage } from "@/lib/providers";

export default function TermsPage() {
  const { isRtl, locale, t } = useLanguage();

  const sections = [
    {
      icon: CheckCircle,
      title: t("terms.acceptance"),
      desc: t("terms.acceptanceDesc"),
      key: "acceptance",
      color: "green",
    },
    {
      icon: FileText,
      title: t("terms.useLicense"),
      desc: t("terms.useLicenseDesc"),
      key: "useLicense",
      color: "blue",
    },
    {
      icon: AlertTriangle,
      title: t("terms.disclaimerTitle"),
      desc: t("terms.disclaimerDesc"),
      key: "disclaimer",
      color: "yellow",
    },
    {
      icon: AlertTriangle,
      title: t("terms.limitations"),
      desc: t("terms.limitationsDesc"),
      key: "limitations",
      color: "red",
    },
    {
      icon: FileText,
      title: t("terms.changes"),
      desc: t("terms.changesDesc"),
      key: "changes",
      color: "purple",
    },
    {
      icon: Scale,
      title: t("terms.governingLaw"),
      desc: t("terms.governingLawDesc"),
      key: "governingLaw",
      color: "gray",
    },
  ];

  const colorClasses: Record<string, { bg: string; text: string }> = {
    green: { bg: "bg-green-500/20", text: "text-emerald-700 dark:text-green-400" },
    blue: { bg: "bg-blue-500/20", text: "text-blue-700 dark:text-blue-400" },
    yellow: { bg: "bg-amber-500/20", text: "text-amber-700 dark:text-yellow-400" },
    red: { bg: "bg-red-500/20", text: "text-red-700 dark:text-red-400" },
    purple: { bg: "bg-purple-500/20", text: "text-purple-700 dark:text-purple-400" },
    gray: { bg: "bg-slate-500/20", text: "text-slate-700 dark:text-gray-300" },
  };

  return (
    <GlassBackground>
      <div className="min-h-[100dvh] max-w-4xl mx-auto px-4 py-8 md:px-6 md:py-12" dir={isRtl ? "rtl" : "ltr"}>
        {/* Header */}
        <m.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <button
            type="button"
            onClick={() => window.history.back()}
            className="flex items-center gap-2 min-h-[44px] theme-text-secondary hover:opacity-100 opacity-85 mb-4 transition-opacity"
          >
            <ArrowLeft className="w-5 h-5 rtl:rotate-180" />
            <span>{isRtl ? "رجوع" : "Back"}</span>
          </button>

          <m.div
            className="inline-flex items-center justify-center w-16 h-16 rounded-3xl bg-gradient-to-br from-blue-500 to-indigo-500 mb-4 shadow-lg"
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.2, type: "spring" }}
          >
            <FileText className="w-8 h-8 text-white" />
          </m.div>

          <h1 className="text-3xl font-bold theme-text-primary mb-2">{t("terms.title")}</h1>
          <span className="inline-flex items-center px-3 py-1 rounded-full glass-strong theme-text-primary text-xs font-medium shadow-sm">
            {t("legal.lastUpdated")}: {locale === "ar" ? "٢٧ ديسمبر ٢٠٢٦" : "December 27, 2026"}
          </span>
        </m.div>

        {/* Intro */}
        <m.div
          className="glass rounded-2xl p-6 mb-6"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25 }}
        >
          <p className="theme-text-secondary leading-relaxed text-sm md:text-base">{t("terms.intro")}</p>
        </m.div>

        {/* Content */}
        <m.div
          className="space-y-4"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
        >
          {sections.map((section, index) => (
            <m.div
              key={section.key}
              className="glass rounded-2xl p-5 md:p-6"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 + index * 0.04 }}
            >
              <div className="flex items-start gap-4">
                <div className={`w-10 h-10 rounded-xl ${colorClasses[section.color].bg} flex items-center justify-center flex-shrink-0`}>
                  <section.icon className={`w-5 h-5 ${colorClasses[section.color].text}`} />
                </div>
                <div className="flex-1">
                  <h2 className="text-base font-semibold theme-text-primary mb-1.5">{section.title}</h2>
                  <p className="theme-text-secondary text-sm leading-relaxed">{section.desc}</p>
                </div>
              </div>
            </m.div>
          ))}
        </m.div>

        {/* Footer */}
        <m.div
          className="mt-8 text-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.7 }}
        >
          <p className="theme-text-muted text-xs">
            {t("app.title")}
          </p>
        </m.div>
      </div>

      <Navigation />
    </GlassBackground>
  );
}
