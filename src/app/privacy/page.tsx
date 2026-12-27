"use client";

import { m } from "framer-motion";
import { Shield, Database, Share2, Lock, User, Mail, ArrowLeft, FileText } from "lucide-react";
import GlassBackground from "@/components/ui/GlassBackground";
import Navigation from "@/components/ui/Navigation";
import { useLanguage } from "@/lib/providers";

export default function PrivacyPage() {
  const { isRtl, locale, t } = useLanguage();

  const sections = [
    { icon: Shield, title: t("privacy.intro"), key: "intro" },
    { icon: Database, title: t("privacy.dataWeCollect"), desc: t("privacy.dataWeCollectDesc"), key: "dataWeCollect" },
    { icon: Database, title: t("privacy.dataStorage"), desc: t("privacy.dataStorageDesc"), key: "dataStorage" },
    { icon: FileText, title: t("privacy.dataUsage"), desc: t("privacy.dataUsageDesc"), key: "dataUsage" },
    { icon: Share2, title: t("privacy.dataSharing"), desc: t("privacy.dataSharingDesc"), key: "dataSharing" },
    { icon: User, title: t("privacy.yourRights"), desc: t("privacy.yourRightsDesc"), key: "yourRights" },
    { icon: Lock, title: t("privacy.security"), desc: t("privacy.securityDesc"), key: "security" },
    { icon: Mail, title: t("privacy.contact"), desc: t("privacy.contactDesc"), key: "contact" },
  ];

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
            className="inline-flex items-center justify-center w-16 h-16 rounded-3xl bg-gradient-to-br from-green-500 to-emerald-500 mb-4 shadow-lg"
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.2, type: "spring" }}
          >
            <Shield className="w-8 h-8 text-white" />
          </m.div>

          <h1 className="text-3xl font-bold theme-text-primary mb-2">{t("privacy.title")}</h1>
          <span className="inline-flex items-center px-3 py-1 rounded-full glass-strong theme-text-primary text-xs font-medium shadow-sm">
            {t("legal.lastUpdated")}: {locale === "ar" ? "٢٧ ديسمبر ٢٠٢٦" : "December 27, 2026"}
          </span>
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
                <div className="w-10 h-10 rounded-xl accent-pill flex items-center justify-center flex-shrink-0">
                  <section.icon className="w-5 h-5" />
                </div>
                <div className="flex-1">
                  <h2 className="text-base font-semibold theme-text-primary mb-1.5">{section.title}</h2>
                  {section.desc && (
                    <p className="theme-text-secondary text-sm leading-relaxed">{section.desc}</p>
                  )}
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
