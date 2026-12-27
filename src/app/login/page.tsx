"use client";

import { useState, useEffect } from "react";
import { m } from "framer-motion";
import { signUp, signIn, verifyServerSession } from "@/lib/auth";
import { useRouter } from "next/navigation";
import GlassBackground from "@/components/ui/GlassBackground";
import { Heart, Loader2, Eye, EyeOff, Globe } from "lucide-react";
import { TranslationKey } from "@/lib/i18n/translations";
import { useLanguage } from "@/lib/providers";

export default function LoginPage() {
  const router = useRouter();
  const { isRtl, locale, toggleLanguage, t } = useLanguage();
  const [isSignUp, setIsSignUp] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  // Redirect if already logged in with a valid server session
  useEffect(() => {
    let active = true;
    verifyServerSession().then((session) => {
      if (active && session) {
        router.push("/");
      }
    });
    return () => {
      active = false;
    };
  }, [router]);

  const getError = (code: string): string => {
    const key = `error.${code}` as TranslationKey;
    return t(key);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!username.trim() || !password.trim()) {
      setError(getError("fillAllFields"));
      return;
    }

    if (username.length < 3) {
      setError(getError("usernameMinLength"));
      return;
    }

    if (isSignUp && password.length < 8) {
      setError(getError("passwordMinLength"));
      return;
    }

    if (isSignUp && password !== confirmPassword) {
      setError(getError("passwordsDoNotMatch"));
      return;
    }

    setIsLoading(true);

    try {
      if (isSignUp) {
        const result = await signUp(username.trim(), password);
        if (result.success) {
          router.push("/");
        } else {
          const errorKey = result.error?.includes("taken") ? "usernameTaken" :
                          result.error?.includes("exists") ? "usernameTaken" :
                          result.error?.includes("network") ? "networkError" :
                          "signUpFailed";
          setError(getError(errorKey));
        }
      } else {
        const result = await signIn(username.trim(), password);
        if (result.success) {
          router.push("/");
        } else {
          const errorKey = result.error?.includes("not found") ? "signInFailed" :
                          result.error?.includes("Incorrect") ? "signInFailed" :
                          result.error?.includes("network") ? "networkError" :
                          "signInFailed";
          setError(getError(errorKey));
        }
      }
    } catch {
      setError(getError("somethingWentWrong"));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <GlassBackground hideNavPadding>
      <div className="min-h-[100dvh] w-full flex items-center justify-center px-4 py-8" dir={isRtl ? "rtl" : "ltr"}>
        <m.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-md"
        >
          {/* Language Toggle */}
          <div className="flex justify-end mb-4">
            <button
              type="button"
              onClick={toggleLanguage}
              className="flex items-center gap-2 px-4 py-2 min-h-[44px] glass recessed-well rounded-xl border border-white/20 hover:opacity-90 transition-colors theme-text-primary shadow-sm"
            >
              <Globe className="w-4 h-4 theme-text-secondary" />
              <span className="text-sm font-semibold theme-text-primary uppercase">
                {locale === "en" ? "عربي" : "EN"}
              </span>
            </button>
          </div>

          {/* Logo */}
          <div className="text-center mb-6">
            <div className="inline-flex flex-col items-center px-6 py-4 rounded-3xl glass-strong shadow-lg">
              <m.div
                className="inline-flex items-center justify-center w-16 h-16 rounded-3xl accent-avatar mb-3 shadow-md"
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ delay: 0.2, type: "spring" }}
              >
                <Heart className="w-8 h-8 text-white" />
              </m.div>
              <h1 className="text-3xl font-bold theme-text-primary mb-1">{t("app.title")}</h1>
              <p className="theme-text-secondary text-sm font-medium">
                {isSignUp ? t("auth.createAccount") : t("auth.welcomeBack")}
              </p>
            </div>
          </div>

          {/* Form */}
          <m.div
            className="glass rounded-3xl p-6 shadow-2xl"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
          >
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Username */}
              <div>
                <label htmlFor="username" className={`block text-sm font-medium theme-text-secondary mb-2 ${isRtl ? "text-right" : ""}`}>
                  {t("auth.username")}
                </label>
                <input
                  id="username"
                  name="username"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/\s/g, ""))}
                  placeholder={isSignUp ? t("auth.chooseUsername") : t("auth.enterUsername")}
                  className={`w-full px-4 py-3 recessed-well rounded-xl theme-text-primary placeholder:text-[var(--text-tertiary)] outline-none focus:border-[var(--accent-border)] focus:ring-2 focus:ring-[var(--accent-soft)] transition-colors ${isRtl ? "text-right" : ""}`}
                  autoComplete="username"
                  maxLength={20}
                  dir="auto"
                />
              </div>

              {/* Password */}
              <div>
                <label htmlFor="password" className={`block text-sm font-medium theme-text-secondary mb-2 ${isRtl ? "text-right" : ""}`}>
                  {t("auth.password")}
                </label>
                <div className="relative">
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={t("auth.enterPassword")}
                    className={`w-full py-3 recessed-well rounded-xl theme-text-primary placeholder:text-[var(--text-tertiary)] outline-none focus:border-[var(--accent-border)] focus:ring-2 focus:ring-[var(--accent-soft)] transition-colors ${isRtl ? "text-right pl-10 pr-4" : "pl-4 pr-10"}`}
                    autoComplete={isSignUp ? "new-password" : "current-password"}
                    dir={isRtl ? "ltr" : undefined}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className={`absolute top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] flex items-center justify-center theme-text-muted hover:text-[var(--text-primary)] transition-colors ${isRtl ? "left-0 right-auto" : "right-0"}`}
                    aria-label={showPassword ? t("auth.hidePassword") : t("auth.showPassword")}
                  >
                    {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                </div>
              </div>

              {/* Confirm Password (Sign Up only) */}
              {isSignUp && (
                <m.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                >
                  <label htmlFor="confirmPassword" className={`block text-sm font-medium theme-text-secondary mb-2 ${isRtl ? "text-right" : ""}`}>
                    {t("auth.confirmPassword")}
                  </label>
                  <input
                    id="confirmPassword"
                    name="confirmPassword"
                    type={showPassword ? "text" : "password"}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder={t("auth.confirmPasswordPlaceholder")}
                    className={`w-full px-4 py-3 recessed-well rounded-xl theme-text-primary placeholder:text-[var(--text-tertiary)] outline-none focus:border-[var(--accent-border)] focus:ring-2 focus:ring-[var(--accent-soft)] transition-colors ${isRtl ? "text-right" : ""}`}
                    autoComplete="new-password"
                    dir={isRtl ? "ltr" : undefined}
                  />
                </m.div>
              )}

              {/* Error */}
              {error && (
                <m.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className={`p-3 bg-red-500/15 border border-red-500/35 rounded-xl stat-negative text-sm font-medium ${isRtl ? "text-right" : ""}`}
                >
                  {error}
                </m.div>
              )}

              {/* Submit */}
              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-3 accent-gradient-btn font-semibold rounded-xl flex items-center justify-center gap-2 hover:opacity-95 transition-opacity disabled:opacity-50 shadow-md"
              >
                {isLoading ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  isSignUp ? t("auth.createAccountBtn") : t("auth.signIn")
                )}
              </button>
            </form>

            {/* Toggle */}
            <div className="mt-6 text-center">
              <button
                type="button"
                onClick={() => {
                  setIsSignUp(!isSignUp);
                  setError("");
                }}
                className="theme-text-secondary hover:text-[var(--text-primary)] font-medium transition-colors text-sm"
              >
                {isSignUp ? t("auth.alreadyHaveAccount") : t("auth.dontHaveAccount")}
              </button>
            </div>
          </m.div>

          {/* Info & Medical Disclaimer */}
          <div className="mt-6 glass rounded-2xl px-4 py-3 text-center shadow-sm">
            <p className="theme-text-primary text-xs font-medium opacity-85">
              {t("auth.syncInfo")}
            </p>
            <p className="theme-text-secondary text-[11px] mt-1 max-w-sm mx-auto leading-relaxed">
              {t("disclaimer.footerNotice")}
            </p>
          </div>
        </m.div>
      </div>
    </GlassBackground>
  );
}
