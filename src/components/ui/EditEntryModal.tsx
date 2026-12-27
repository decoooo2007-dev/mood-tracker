"use client";

import { useState, useEffect, useMemo } from "react";
import { m, AnimatePresence } from "framer-motion";
import { X, Loader2, Plus, Lock } from "lucide-react";
import { MoodEntry, MoodType } from "@/types/mood";
import { moodOptions, commonTags, getCustomTags, saveCustomTag } from "@/lib/moods";
import { getStoredAppearance, MOOD_AURA_BLOBS, type MoodButtonStyle } from "@/lib/theme";
import { useLanguage } from "@/lib/providers";

interface EditEntryModalProps {
  isOpen: boolean;
  onClose: () => void;
  entry: MoodEntry | null;
  onSave: (updates: {
    mood?: MoodType;
    intensity?: number;
    text?: string;
    tags?: string[];
  }) => void;
  isSaving: boolean;
  locale?: string;
}

export default function EditEntryModal({
  isOpen,
  onClose,
  entry,
  onSave,
  isSaving,
}: EditEntryModalProps) {
  const { t, tmood, ttag, isRtl } = useLanguage();

  const [selectedMood, setSelectedMood] = useState<number | null>(null);
  const [intensity, setIntensity] = useState(50);
  const [text, setText] = useState("");
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [customTags, setCustomTags] = useState<string[]>(() => getCustomTags());
  const [isAddingTag, setIsAddingTag] = useState(false);
  const [newTagText, setNewTagText] = useState("");
  const [moodStyle, setMoodStyle] = useState<MoodButtonStyle>("hybrid");

  useEffect(() => {
    const syncStyle = () => {
      setMoodStyle(getStoredAppearance().moodStyle);
    };
    syncStyle();
    window.addEventListener("moodflow-appearance-change", syncStyle);
    return () => window.removeEventListener("moodflow-appearance-change", syncStyle);
  }, []);

  const allAvailableTags = useMemo(() => {
    const merged = [...commonTags, ...customTags];
    const seen = new Set(merged.map((t) => t.toLowerCase()));
    for (const tag of entry?.tags || []) {
      const trimmed = tag.trim();
      if (trimmed && !seen.has(trimmed.toLowerCase())) {
        seen.add(trimmed.toLowerCase());
        merged.push(trimmed);
      }
    }
    return merged;
  }, [customTags, entry]);

  const handleSaveCustomTag = () => {
    const trimmed = newTagText.trim();
    if (!trimmed) return;
    const updated = saveCustomTag(trimmed);
    setCustomTags(updated);
    if (!selectedTags.includes(trimmed)) {
      setSelectedTags((prev) => [...prev, trimmed]);
    }
    setNewTagText("");
    setIsAddingTag(false);
  };

  useEffect(() => {
    if (entry) {
      const moodIndex = moodOptions.findIndex((m) => m.label === entry.mood);
      setSelectedMood(moodIndex >= 0 ? moodIndex : null);
      setIntensity(Math.max(1, Math.min(100, Math.round(entry.intensity ?? 50))));
      setText(entry.text || "");
      setSelectedTags(entry.tags || []);
    }
  }, [entry]);

  // Escape key handler
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleSave = () => {
    if (selectedMood === null) return;

    const moodLabel = moodOptions[selectedMood].label as MoodType;

    onSave({
      mood: moodLabel,
      intensity: Math.max(1, Math.min(100, Math.round(intensity))),
      ...(entry?.noteLocked ? {} : { text: text.trim() }),
      tags: selectedTags,
    });
  };

  if (!entry) return null;

  const moodBtnClass =
    moodStyle === "orbs"
      ? "mood-btn-orbs"
      : moodStyle === "keycaps"
      ? "mood-btn-keycaps"
      : "mood-btn-hybrid";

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
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-entry-modal-title"
          >
            <m.div
              className="w-full max-w-md glass-modal rounded-3xl border border-white/20 shadow-2xl overflow-hidden max-h-[90vh] overflow-y-auto"
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              transition={{ type: "spring", damping: 25 }}
              dir={isRtl ? "rtl" : "ltr"}
            >
              {/* Header */}
              <div className="flex items-center justify-between p-4 border-b border-white/10">
                <h2 id="edit-entry-modal-title" className="text-base font-semibold theme-text-primary">
                  {t("history.editEntry")}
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
                {/* Mood Selector (Hybrid / Keycaps / Orbs) */}
                <div>
                  <label className="block text-xs theme-text-secondary font-medium mb-2">
                    {t("select.mood")}
                  </label>
                  <div className="grid grid-cols-5 gap-2">
                    {moodOptions.map((mood, index) => {
                      const isSelected = selectedMood === index;
                      const aura = MOOD_AURA_BLOBS[mood.label];
                      return (
                        <button
                          key={mood.label}
                          type="button"
                          onClick={() => setSelectedMood(index)}
                          className={`${moodBtnClass} ${isSelected ? "selected" : ""} flex flex-col items-center justify-center p-2 min-h-[68px]`}
                          style={
                            {
                              "--mood-glow": aura.blob,
                              "--mood-color": aura.color,
                            } as React.CSSProperties
                          }
                          aria-pressed={isSelected}
                        >
                          <span className={`text-xl mb-1 emoji ${isSelected ? "mood-selected-emoji" : ""}`}>
                            {mood.emoji}
                          </span>
                          <span
                            className={`text-[10px] theme-text-primary ${
                              isSelected ? "font-bold" : "opacity-80"
                            }`}
                          >
                            {tmood(mood.label)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Thick Capsule Intensity Slider */}
                <div>
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-xs theme-text-secondary font-medium">
                      {t("entry.intensity")}
                    </span>
                    <span className="text-xs theme-text-primary font-bold font-mono recessed-well px-2.5 py-0.5 rounded-full tabular-nums">
                      <bdi dir="ltr">{intensity}%</bdi>
                    </span>
                  </div>
                  <div className="relative h-6 rounded-full recessed-well p-1 overflow-hidden flex items-center">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${intensity}%`,
                        background:
                          "linear-gradient(90deg, var(--accent-from), var(--accent-via), var(--accent-to))",
                        boxShadow: "0 0 14px var(--accent-soft)",
                      }}
                    />
                    <input
                      type="range"
                      min="1"
                      max="100"
                      value={intensity}
                      onChange={(e) =>
                        setIntensity(
                          Math.max(1, Math.min(100, parseInt(e.target.value, 10) || 1))
                        )
                      }
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                      aria-label={t("entry.intensity")}
                    />
                  </div>
                </div>

                {/* Tags (Preset + Custom) */}
                <div>
                  <label className="block text-xs theme-text-secondary font-medium mb-2">
                    {t("entry.tags")}
                  </label>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {allAvailableTags.map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => toggleTag(tag)}
                        className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                          selectedTags.includes(tag)
                            ? "accent-tag-active"
                            : "recessed-well theme-text-secondary hover:opacity-90"
                        }`}
                      >
                        {ttag(tag)}
                      </button>
                    ))}

                    {/* Add Custom Tag Chip */}
                    {!isAddingTag ? (
                      <button
                        type="button"
                        onClick={() => setIsAddingTag(true)}
                        className="px-2.5 py-1 rounded-full text-xs font-medium accent-pill flex items-center gap-1 transition-opacity"
                      >
                        <Plus className="w-3 h-3" />
                        <span>{t("tag.addCustom")}</span>
                      </button>
                    ) : (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={newTagText}
                          onChange={(e) => setNewTagText(e.target.value)}
                          placeholder={t("tag.newPlaceholder")}
                          className="px-2.5 py-1 recessed-well rounded-lg text-xs theme-text-primary outline-none"
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              handleSaveCustomTag();
                            }
                          }}
                          autoFocus
                        />
                        <button
                          type="button"
                          onClick={handleSaveCustomTag}
                          className="px-2.5 py-1 accent-gradient-btn rounded-lg text-xs font-semibold"
                        >
                          {t("tag.save")}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setIsAddingTag(false);
                            setNewTagText("");
                          }}
                          className="px-2 py-1 recessed-well theme-text-secondary rounded-lg text-xs"
                        >
                          {t("tag.cancel")}
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Text (Optional, protected if locked) */}
                <div>
                  <label className="block text-xs theme-text-secondary font-medium mb-2">
                    {t("entry.journal")}
                  </label>
                  {entry.noteLocked ? (
                    <div className="p-3.5 rounded-2xl recessed-well flex items-center gap-2.5 text-xs theme-text-secondary">
                      <Lock className="w-4 h-4 shrink-0" style={{ color: "var(--accent-solid)" }} />
                      <span>
                        {isRtl
                          ? "هذه الملاحظة مشفرة ومقفلة. سجل الدخول بكلمة المرور لعرضها أو تعديلها دون فقدان محتواها."
                          : "Locked — sign in with your password to view or edit this encrypted note."}
                      </span>
                    </div>
                  ) : (
                    <textarea
                      value={text}
                      onChange={(e) => setText(e.target.value)}
                      placeholder={t("entry.journal")}
                      className="w-full h-24 p-3 rounded-2xl recessed-well theme-text-primary placeholder:text-[var(--text-tertiary)] outline-none resize-none text-sm"
                      dir={isRtl ? "rtl" : "ltr"}
                    />
                  )}
                </div>
              </div>

              {/* Footer */}
              <div className="p-4 border-t border-white/10 flex gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 py-2.5 min-h-[44px] rounded-xl recessed-well theme-text-primary font-medium hover:opacity-90 transition-opacity text-sm"
                >
                  {t("settings.cancel")}
                </button>
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={selectedMood === null || isSaving}
                  className="flex-1 py-2.5 min-h-[44px] rounded-xl font-medium flex items-center justify-center gap-2 accent-gradient-btn transition-opacity text-sm disabled:opacity-50"
                >
                  {isSaving ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    t("entry.save")
                  )}
                </button>
              </div>
            </m.div>
          </div>
        </>
      )}
    </AnimatePresence>
  );
}
