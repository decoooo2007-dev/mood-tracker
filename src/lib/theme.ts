import type { MoodType } from "@/types/mood";
import type { ScenicSceneKey } from "@/lib/scenic-scenes";

export type MoodButtonStyle = "hybrid" | "keycaps" | "orbs";
export type SpotlightStyle = "classic" | "accent";

export interface PaletteVariant {
  bgPrimary: string;
  bgStart: string;
  bgMid: string;
  bgEnd: string;
  blob1: string;
  blob2: string;
  blob3: string;
  accentFrom: string;
  accentVia: string;
  accentTo: string;
  accentSolid: string;
  accentSoft: string;
  accentBorder: string;
  accentText: string;
  spotPrism: string;
  cardBase: string;
  lightShadow?: string;
  chartStroke: string;
  chartDot: string;
}

export interface ThemePalette {
  id: number;
  nameEn: string;
  nameAr: string;
  swatch: string;
  isScenicCanvas?: boolean;
  scenicKey?: ScenicSceneKey;
  dark: PaletteVariant;
  light: PaletteVariant;
}

export const DEFAULT_PALETTE_ID = 10; // Mashrabiya Arcade & Fountain
export const DEFAULT_MOOD_STYLE: MoodButtonStyle = "hybrid";
export const DEFAULT_SPOTLIGHT_STYLE: SpotlightStyle = "classic";

export const PALETTE_STORAGE_KEY = "moodflow-palette";
export const MOOD_STYLE_STORAGE_KEY = "moodflow-mood-style";
export const SPOTLIGHT_STORAGE_KEY = "moodflow-spotlight";
export const MOOD_REACTIVE_STORAGE_KEY = "moodflow-mood-reactive";

export const PALETTES: ThemePalette[] = [
  {
    id: 10,
    nameEn: "Mashrabiya Arcade & Fountain",
    nameAr: "رواق المشربية والنافورة",
    swatch: "linear-gradient(135deg, #e8decb, #0f6e6e, #b07b38)",
    isScenicCanvas: true,
    scenicKey: "mashrabiya-arcade",
    light: {
      bgPrimary: "#e8decb",
      bgStart: "#f1e9da",
      bgMid: "#e8decb",
      bgEnd: "#ddd0b8",
      blob1: "rgba(15, 110, 110, 0.14)",
      blob2: "rgba(176, 123, 56, 0.14)",
      blob3: "rgba(22, 94, 99, 0.10)",
      accentFrom: "#0f6e6e",
      accentVia: "#165e63",
      accentTo: "#b07b38",
      accentSolid: "#0f6e6e",
      accentSoft: "rgba(15, 110, 110, 0.12)",
      accentBorder: "rgba(15, 110, 110, 0.30)",
      accentText: "#231c14",
      spotPrism: "rgba(15, 110, 110, 0.14)",
      cardBase: "rgba(255, 252, 246, 0.86)",
      lightShadow: "rgba(35, 28, 20, 0.16)",
      chartStroke: "#0f6e6e",
      chartDot: "#b07b38",
    },
    dark: {
      bgPrimary: "#16120e",
      bgStart: "#120e0b",
      bgMid: "#1b1510",
      bgEnd: "#221a13",
      blob1: "rgba(37, 150, 150, 0.18)",
      blob2: "rgba(207, 150, 76, 0.16)",
      blob3: "rgba(30, 128, 134, 0.14)",
      accentFrom: "#259696",
      accentVia: "#1e8086",
      accentTo: "#cf964c",
      accentSolid: "#259696",
      accentSoft: "rgba(37, 150, 150, 0.22)",
      accentBorder: "rgba(77, 186, 186, 0.42)",
      accentText: "#ede5d8",
      spotPrism: "rgba(37, 150, 150, 0.18)",
      cardBase: "rgba(22, 18, 14, 0.76)",
      chartStroke: "#4dbaba",
      chartDot: "#cf964c",
    },
  },
  {
    id: 12,
    nameEn: "Nile Canal & Palms",
    nameAr: "قناة النيل والنخيل",
    swatch: "linear-gradient(135deg, #dfe8e2, #1d6f6a, #9a7b4f)",
    isScenicCanvas: true,
    scenicKey: "nile-canal",
    light: {
      bgPrimary: "#dfe8e2",
      bgStart: "#edf3ef",
      bgMid: "#dfe8e2",
      bgEnd: "#d4dfd7",
      blob1: "rgba(29, 111, 106, 0.14)",
      blob2: "rgba(154, 123, 79, 0.14)",
      blob3: "rgba(43, 122, 91, 0.10)",
      accentFrom: "#1d6f6a",
      accentVia: "#2b7a5b",
      accentTo: "#9a7b4f",
      accentSolid: "#1d6f6a",
      accentSoft: "rgba(29, 111, 106, 0.12)",
      accentBorder: "rgba(29, 111, 106, 0.30)",
      accentText: "#162d2a",
      spotPrism: "rgba(29, 111, 106, 0.14)",
      cardBase: "rgba(252, 254, 252, 0.86)",
      lightShadow: "rgba(22, 45, 42, 0.14)",
      chartStroke: "#1d6f6a",
      chartDot: "#9a7b4f",
    },
    dark: {
      bgPrimary: "#0f1716",
      bgStart: "#0c1312",
      bgMid: "#131e1c",
      bgEnd: "#172421",
      blob1: "rgba(52, 160, 152, 0.18)",
      blob2: "rgba(190, 154, 98, 0.14)",
      blob3: "rgba(49, 155, 118, 0.14)",
      accentFrom: "#34a098",
      accentVia: "#319b76",
      accentTo: "#be9a62",
      accentSolid: "#34a098",
      accentSoft: "rgba(52, 160, 152, 0.22)",
      accentBorder: "rgba(92, 196, 188, 0.42)",
      accentText: "#dfece9",
      spotPrism: "rgba(52, 160, 152, 0.18)",
      cardBase: "rgba(15, 23, 22, 0.76)",
      chartStroke: "#5cc4bc",
      chartDot: "#be9a62",
    },
  },
  {
    id: 13,
    nameEn: "Olive Terrace & Water",
    nameAr: "شرفة الزيتون والماء",
    swatch: "linear-gradient(135deg, #e8e3d6, #3d7b74, #5c734e)",
    isScenicCanvas: true,
    scenicKey: "olive-terrace",
    light: {
      bgPrimary: "#e8e3d6",
      bgStart: "#f2eee4",
      bgMid: "#e8e3d6",
      bgEnd: "#dcd5c4",
      blob1: "rgba(61, 123, 116, 0.14)",
      blob2: "rgba(92, 115, 78, 0.14)",
      blob3: "rgba(153, 125, 86, 0.10)",
      accentFrom: "#3d7b74",
      accentVia: "#5c734e",
      accentTo: "#997d56",
      accentSolid: "#3d7b74",
      accentSoft: "rgba(61, 123, 116, 0.12)",
      accentBorder: "rgba(61, 123, 116, 0.30)",
      accentText: "#232a20",
      spotPrism: "rgba(61, 123, 116, 0.14)",
      cardBase: "rgba(253, 251, 247, 0.86)",
      lightShadow: "rgba(35, 42, 32, 0.14)",
      chartStroke: "#3d7b74",
      chartDot: "#5c734e",
    },
    dark: {
      bgPrimary: "#141813",
      bgStart: "#10140f",
      bgMid: "#191f18",
      bgEnd: "#1f261d",
      blob1: "rgba(86, 162, 152, 0.18)",
      blob2: "rgba(126, 156, 108, 0.15)",
      blob3: "rgba(182, 152, 108, 0.12)",
      accentFrom: "#56a298",
      accentVia: "#7e9c6c",
      accentTo: "#b6986c",
      accentSolid: "#56a298",
      accentSoft: "rgba(86, 162, 152, 0.22)",
      accentBorder: "rgba(122, 196, 186, 0.42)",
      accentText: "#e6ebe1",
      spotPrism: "rgba(86, 162, 152, 0.18)",
      cardBase: "rgba(20, 24, 19, 0.76)",
      chartStroke: "#7ac4ba",
      chartDot: "#b6986c",
    },
  },
  {
    id: 14,
    nameEn: "Nile Canal — Live Loop",
    nameAr: "قناة النيل — فيديو مستمر",
    swatch: "linear-gradient(135deg, #d7e7e0, #16736c, #9a7b4f)",
    isScenicCanvas: true,
    scenicKey: "nile-canal-ambient",
    light: {
      bgPrimary: "#dfe8e2",
      bgStart: "#edf3ef",
      bgMid: "#dfe8e2",
      bgEnd: "#d4dfd7",
      blob1: "rgba(29, 111, 106, 0.14)",
      blob2: "rgba(154, 123, 79, 0.14)",
      blob3: "rgba(43, 122, 91, 0.10)",
      accentFrom: "#1d6f6a",
      accentVia: "#2b7a5b",
      accentTo: "#9a7b4f",
      accentSolid: "#1d6f6a",
      accentSoft: "rgba(29, 111, 106, 0.12)",
      accentBorder: "rgba(29, 111, 106, 0.30)",
      accentText: "#162d2a",
      spotPrism: "rgba(29, 111, 106, 0.14)",
      cardBase: "rgba(252, 254, 252, 0.89)",
      lightShadow: "rgba(22, 45, 42, 0.14)",
      chartStroke: "#1d6f6a",
      chartDot: "#9a7b4f",
    },
    dark: {
      bgPrimary: "#0f1716",
      bgStart: "#0c1312",
      bgMid: "#131e1c",
      bgEnd: "#172421",
      blob1: "rgba(52, 160, 152, 0.18)",
      blob2: "rgba(190, 154, 98, 0.14)",
      blob3: "rgba(49, 155, 118, 0.14)",
      accentFrom: "#34a098",
      accentVia: "#319b76",
      accentTo: "#be9a62",
      accentSolid: "#34a098",
      accentSoft: "rgba(52, 160, 152, 0.22)",
      accentBorder: "rgba(92, 196, 188, 0.42)",
      accentText: "#dfece9",
      spotPrism: "rgba(52, 160, 152, 0.18)",
      cardBase: "rgba(15, 23, 22, 0.80)",
      chartStroke: "#5cc4bc",
      chartDot: "#be9a62",
    },
  },
  {
    id: 15,
    nameEn: "Olive Terrace — Live Loop",
    nameAr: "شرفة الزيتون — فيديو مستمر",
    swatch: "linear-gradient(135deg, #e5dfd0, #2f776e, #5c734e)",
    isScenicCanvas: true,
    scenicKey: "olive-terrace-ambient",
    light: {
      bgPrimary: "#e8e3d6",
      bgStart: "#f2eee4",
      bgMid: "#e8e3d6",
      bgEnd: "#dcd5c4",
      blob1: "rgba(61, 123, 116, 0.14)",
      blob2: "rgba(92, 115, 78, 0.14)",
      blob3: "rgba(153, 125, 86, 0.10)",
      accentFrom: "#3d7b74",
      accentVia: "#5c734e",
      accentTo: "#997d56",
      accentSolid: "#3d7b74",
      accentSoft: "rgba(61, 123, 116, 0.12)",
      accentBorder: "rgba(61, 123, 116, 0.30)",
      accentText: "#232a20",
      spotPrism: "rgba(61, 123, 116, 0.14)",
      cardBase: "rgba(253, 251, 247, 0.89)",
      lightShadow: "rgba(35, 42, 32, 0.14)",
      chartStroke: "#3d7b74",
      chartDot: "#5c734e",
    },
    dark: {
      bgPrimary: "#141813",
      bgStart: "#10140f",
      bgMid: "#191f18",
      bgEnd: "#1f261d",
      blob1: "rgba(86, 162, 152, 0.18)",
      blob2: "rgba(126, 156, 108, 0.15)",
      blob3: "rgba(182, 152, 108, 0.12)",
      accentFrom: "#56a298",
      accentVia: "#7e9c6c",
      accentTo: "#b6986c",
      accentSolid: "#56a298",
      accentSoft: "rgba(86, 162, 152, 0.22)",
      accentBorder: "rgba(122, 196, 186, 0.42)",
      accentText: "#e6ebe1",
      spotPrism: "rgba(86, 162, 152, 0.18)",
      cardBase: "rgba(20, 24, 19, 0.80)",
      chartStroke: "#7ac4ba",
      chartDot: "#b6986c",
    },
  },
  {
    id: 16,
    nameEn: "Cloud Arches & Water",
    nameAr: "ممر الغيوم والأقواس",
    swatch: "linear-gradient(135deg, #d7e8f2, #b89862, #386b82)",
    isScenicCanvas: true,
    scenicKey: "cloud-arches",
    light: {
      bgPrimary: "#e3ecf2",
      bgStart: "#eef4f8",
      bgMid: "#e3ecf2",
      bgEnd: "#ebe3d4",
      blob1: "rgba(56, 107, 130, 0.14)",
      blob2: "rgba(184, 152, 98, 0.14)",
      blob3: "rgba(110, 146, 168, 0.10)",
      accentFrom: "#285d75",
      accentVia: "#3b768c",
      accentTo: "#b89252",
      accentSolid: "#285d75",
      accentSoft: "rgba(40, 93, 117, 0.12)",
      accentBorder: "rgba(40, 93, 117, 0.30)",
      accentText: "#1b2e3a",
      spotPrism: "rgba(40, 93, 117, 0.14)",
      cardBase: "rgba(252, 253, 255, 0.86)",
      lightShadow: "rgba(27, 46, 58, 0.14)",
      chartStroke: "#285d75",
      chartDot: "#b89252",
    },
    dark: {
      bgPrimary: "#0f1720",
      bgStart: "#0b121a",
      bgMid: "#131e29",
      bgEnd: "#192531",
      blob1: "rgba(88, 156, 186, 0.18)",
      blob2: "rgba(206, 170, 106, 0.15)",
      blob3: "rgba(72, 134, 162, 0.14)",
      accentFrom: "#589cba",
      accentVia: "#4886a2",
      accentTo: "#ceaa6a",
      accentSolid: "#589cba",
      accentSoft: "rgba(88, 156, 186, 0.22)",
      accentBorder: "rgba(128, 186, 212, 0.42)",
      accentText: "#e5eff5",
      spotPrism: "rgba(88, 156, 186, 0.18)",
      cardBase: "rgba(15, 23, 32, 0.78)",
      chartStroke: "#80bad4",
      chartDot: "#ceaa6a",
    },
  },
  {
    id: 9,
    nameEn: "Sunlit Terrace",
    nameAr: "شرفة الشمس الساحلية",
    swatch: "linear-gradient(135deg, #cde4ef, #198a96, #d46b5a)",
    isScenicCanvas: true,
    scenicKey: "sunlit-terrace",
    light: {
      bgPrimary: "#cde4ef",
      bgStart: "#d9ecf5",
      bgMid: "#eef7fa",
      bgEnd: "#f6efe4",
      blob1: "rgba(25, 138, 150, 0.18)",
      blob2: "rgba(22, 133, 114, 0.14)",
      blob3: "rgba(212, 107, 90, 0.12)",
      accentFrom: "#198a96",
      accentVia: "#168572",
      accentTo: "#d46b5a",
      accentSolid: "#198a96",
      accentSoft: "rgba(25, 138, 150, 0.12)",
      accentBorder: "rgba(25, 138, 150, 0.30)",
      accentText: "#0f3142",
      spotPrism: "rgba(25, 138, 150, 0.14)",
      cardBase: "rgba(255, 255, 255, 0.84)",
      lightShadow: "rgba(15, 49, 66, 0.16)",
      chartStroke: "#198a96",
      chartDot: "#d46b5a",
    },
    dark: {
      bgPrimary: "#0a1924",
      bgStart: "#091822",
      bgMid: "#0f2838",
      bgEnd: "#152b34",
      blob1: "rgba(34, 166, 179, 0.24)",
      blob2: "rgba(27, 163, 141, 0.20)",
      blob3: "rgba(224, 122, 104, 0.16)",
      accentFrom: "#22a6b3",
      accentVia: "#1ba38d",
      accentTo: "#e07a68",
      accentSolid: "#22a6b3",
      accentSoft: "rgba(34, 166, 179, 0.22)",
      accentBorder: "rgba(56, 189, 198, 0.44)",
      accentText: "#cdeff2",
      spotPrism: "rgba(34, 166, 179, 0.18)",
      cardBase: "rgba(12, 30, 44, 0.72)",
      chartStroke: "#38BDF8",
      chartDot: "#E07A68",
    },
  },
  {
    id: 11,
    nameEn: "Triple Arches Courtyard",
    nameAr: "فناء الأقواس الثلاثة",
    swatch: "linear-gradient(135deg, #ebe3d4, #1c6b78, #b86b3a)",
    isScenicCanvas: true,
    scenicKey: "triple-arches",
    light: {
      bgPrimary: "#ebe3d4",
      bgStart: "#f3ede1",
      bgMid: "#ebe3d4",
      bgEnd: "#dfd3bf",
      blob1: "rgba(28, 107, 120, 0.14)",
      blob2: "rgba(184, 107, 58, 0.14)",
      blob3: "rgba(20, 92, 107, 0.10)",
      accentFrom: "#1c6b78",
      accentVia: "#145c6b",
      accentTo: "#b86b3a",
      accentSolid: "#1c6b78",
      accentSoft: "rgba(28, 107, 120, 0.12)",
      accentBorder: "rgba(28, 107, 120, 0.30)",
      accentText: "#241d15",
      spotPrism: "rgba(28, 107, 120, 0.14)",
      cardBase: "rgba(255, 252, 246, 0.86)",
      lightShadow: "rgba(36, 29, 21, 0.16)",
      chartStroke: "#1c6b78",
      chartDot: "#b86b3a",
    },
    dark: {
      bgPrimary: "#15120f",
      bgStart: "#110e0c",
      bgMid: "#1a1612",
      bgEnd: "#221b15",
      blob1: "rgba(45, 141, 156, 0.18)",
      blob2: "rgba(212, 134, 83, 0.16)",
      blob3: "rgba(35, 120, 135, 0.14)",
      accentFrom: "#2d8d9c",
      accentVia: "#237887",
      accentTo: "#d48653",
      accentSolid: "#2d8d9c",
      accentSoft: "rgba(45, 141, 156, 0.22)",
      accentBorder: "rgba(86, 178, 192, 0.42)",
      accentText: "#efe7da",
      spotPrism: "rgba(45, 141, 156, 0.18)",
      cardBase: "rgba(21, 18, 15, 0.76)",
      chartStroke: "#56b2c0",
      chartDot: "#d48653",
    },
  },
  {
    id: 4,
    nameEn: "Nile Sapphire",
    nameAr: "ياقوت النيل الذهبي",
    swatch: "linear-gradient(135deg, #2563eb, #14b8a6, #eab308)",
    dark: {
      bgPrimary: "#060C1A",
      bgStart: "#070d1f",
      bgMid: "#172554",
      bgEnd: "#083344",
      blob1: "rgba(59, 130, 246, 0.42)",
      blob2: "rgba(20, 184, 166, 0.30)",
      blob3: "rgba(234, 179, 8, 0.24)",
      accentFrom: "#3b82f6",
      accentVia: "#14b8a6",
      accentTo: "#eab308",
      accentSolid: "#3b82f6",
      accentSoft: "rgba(59, 130, 246, 0.22)",
      accentBorder: "rgba(96, 165, 250, 0.45)",
      accentText: "#bfdbfe",
      spotPrism: "rgba(234, 179, 8, 0.20)",
      cardBase: "rgba(255, 255, 255, 0.06)",
      chartStroke: "#60A5FA",
      chartDot: "#FACC15",
    },
    light: {
      bgPrimary: "#EFF6FF",
      bgStart: "#dbeafe",
      bgMid: "#ccfbf1",
      bgEnd: "#fef9c3",
      blob1: "rgba(59, 130, 246, 0.30)",
      blob2: "rgba(20, 184, 166, 0.28)",
      blob3: "rgba(234, 179, 8, 0.24)",
      accentFrom: "#1d4ed8",
      accentVia: "#0d9488",
      accentTo: "#ca8a04",
      accentSolid: "#1d4ed8",
      accentSoft: "rgba(29, 78, 216, 0.12)",
      accentBorder: "rgba(29, 78, 216, 0.3)",
      accentText: "#1e3a8a",
      spotPrism: "rgba(59, 130, 246, 0.18)",
      cardBase: "rgba(255, 255, 255, 0.66)",
      lightShadow: "rgba(29, 78, 216, 0.12)",
      chartStroke: "#2563EB",
      chartDot: "#CA8A04",
    },
  },
  {
    id: 1,
    nameEn: "Amethyst Rose",
    nameAr: "أرجوان الورد السماوي",
    swatch: "linear-gradient(135deg, #7c3aed, #ec4899, #38bdf8)",
    dark: {
      bgPrimary: "#0A0914",
      bgStart: "#3b0764",
      bgMid: "#1e1b4b",
      bgEnd: "#0c4a6e",
      blob1: "rgba(168, 85, 247, 0.42)",
      blob2: "rgba(236, 72, 153, 0.30)",
      blob3: "rgba(56, 189, 248, 0.28)",
      accentFrom: "#a855f7",
      accentVia: "#ec4899",
      accentTo: "#38bdf8",
      accentSolid: "#a855f7",
      accentSoft: "rgba(168, 85, 247, 0.24)",
      accentBorder: "rgba(192, 132, 252, 0.44)",
      accentText: "#e9d5ff",
      spotPrism: "rgba(192, 132, 252, 0.24)",
      cardBase: "rgba(255, 255, 255, 0.065)",
      chartStroke: "#C084FC",
      chartDot: "#38BDF8",
    },
    light: {
      bgPrimary: "#F3EFFE",
      bgStart: "#ddd6fe",
      bgMid: "#fce7f3",
      bgEnd: "#e0f2fe",
      blob1: "rgba(139, 92, 246, 0.36)",
      blob2: "rgba(236, 72, 153, 0.26)",
      blob3: "rgba(14, 165, 233, 0.28)",
      accentFrom: "#7c3aed",
      accentVia: "#db2777",
      accentTo: "#0284c7",
      accentSolid: "#7c3aed",
      accentSoft: "rgba(124, 58, 237, 0.13)",
      accentBorder: "rgba(124, 58, 237, 0.32)",
      accentText: "#5b21b6",
      spotPrism: "rgba(168, 85, 247, 0.18)",
      cardBase: "rgba(255, 255, 255, 0.64)",
      lightShadow: "rgba(109, 40, 217, 0.14)",
      chartStroke: "#7C3AED",
      chartDot: "#0284C7",
    },
  },
  {
    id: 2,
    nameEn: "Borealis Emerald",
    nameAr: "شفق الزمرد الفيروزي",
    swatch: "linear-gradient(135deg, #10b981, #06b6d4, #8b5cf6)",
    dark: {
      bgPrimary: "#051116",
      bgStart: "#042f2e",
      bgMid: "#0f172a",
      bgEnd: "#2e1065",
      blob1: "rgba(16, 185, 129, 0.40)",
      blob2: "rgba(6, 182, 212, 0.32)",
      blob3: "rgba(139, 92, 246, 0.28)",
      accentFrom: "#10b981",
      accentVia: "#06b6d4",
      accentTo: "#8b5cf6",
      accentSolid: "#10b981",
      accentSoft: "rgba(16, 185, 129, 0.22)",
      accentBorder: "rgba(52, 211, 153, 0.44)",
      accentText: "#a7f3d0",
      spotPrism: "rgba(45, 212, 191, 0.22)",
      cardBase: "rgba(255, 255, 255, 0.06)",
      chartStroke: "#34D399",
      chartDot: "#A78BFA",
    },
    light: {
      bgPrimary: "#ECFDF7",
      bgStart: "#d1fae5",
      bgMid: "#e0f2fe",
      bgEnd: "#ede9fe",
      blob1: "rgba(16, 185, 129, 0.34)",
      blob2: "rgba(6, 182, 212, 0.28)",
      blob3: "rgba(139, 92, 246, 0.24)",
      accentFrom: "#059669",
      accentVia: "#0891b2",
      accentTo: "#7c3aed",
      accentSolid: "#059669",
      accentSoft: "rgba(5, 150, 105, 0.13)",
      accentBorder: "rgba(5, 150, 105, 0.32)",
      accentText: "#065f46",
      spotPrism: "rgba(16, 185, 129, 0.18)",
      cardBase: "rgba(255, 255, 255, 0.66)",
      lightShadow: "rgba(5, 150, 105, 0.13)",
      chartStroke: "#059669",
      chartDot: "#7C3AED",
    },
  },
  {
    id: 3,
    nameEn: "Velvet Dusk",
    nameAr: "غسق العنبر المخملي",
    swatch: "linear-gradient(135deg, #4f46e5, #f43f5e, #f59e0b)",
    dark: {
      bgPrimary: "#110B14",
      bgStart: "#0f172a",
      bgMid: "#3b0764",
      bgEnd: "#431407",
      blob1: "rgba(99, 102, 241, 0.38)",
      blob2: "rgba(244, 63, 94, 0.32)",
      blob3: "rgba(245, 158, 11, 0.26)",
      accentFrom: "#6366f1",
      accentVia: "#f43f5e",
      accentTo: "#f59e0b",
      accentSolid: "#f43f5e",
      accentSoft: "rgba(244, 63, 94, 0.22)",
      accentBorder: "rgba(251, 113, 133, 0.44)",
      accentText: "#fecdd3",
      spotPrism: "rgba(251, 146, 60, 0.22)",
      cardBase: "rgba(255, 255, 255, 0.065)",
      chartStroke: "#FB7185",
      chartDot: "#FBBF24",
    },
    light: {
      bgPrimary: "#FFF5F7",
      bgStart: "#e0e7ff",
      bgMid: "#ffe4e6",
      bgEnd: "#fef3c7",
      blob1: "rgba(99, 102, 241, 0.28)",
      blob2: "rgba(244, 63, 94, 0.28)",
      blob3: "rgba(245, 158, 11, 0.26)",
      accentFrom: "#4f46e5",
      accentVia: "#e11d48",
      accentTo: "#d97706",
      accentSolid: "#e11d48",
      accentSoft: "rgba(225, 29, 72, 0.12)",
      accentBorder: "rgba(225, 29, 72, 0.3)",
      accentText: "#9f1239",
      spotPrism: "rgba(244, 63, 94, 0.16)",
      cardBase: "rgba(255, 255, 255, 0.68)",
      lightShadow: "rgba(225, 29, 72, 0.12)",
      chartStroke: "#E11D48",
      chartDot: "#D97706",
    },
  },
  {
    id: 5,
    nameEn: "Cyber Prism",
    nameAr: "طيف الفيروز النيلي",
    swatch: "linear-gradient(135deg, #06b6d4, #6366f1, #e879f9)",
    dark: {
      bgPrimary: "#070914",
      bgStart: "#082f49",
      bgMid: "#1e1b4b",
      bgEnd: "#4a044e",
      blob1: "rgba(34, 211, 238, 0.38)",
      blob2: "rgba(99, 102, 241, 0.35)",
      blob3: "rgba(232, 121, 249, 0.28)",
      accentFrom: "#06b6d4",
      accentVia: "#6366f1",
      accentTo: "#d946ef",
      accentSolid: "#0ea5e9",
      accentSoft: "rgba(6, 182, 212, 0.22)",
      accentBorder: "rgba(56, 189, 248, 0.44)",
      accentText: "#bae6fd",
      spotPrism: "rgba(56, 189, 248, 0.24)",
      cardBase: "rgba(255, 255, 255, 0.065)",
      chartStroke: "#22D3EE",
      chartDot: "#E879F9",
    },
    light: {
      bgPrimary: "#ECFEFF",
      bgStart: "#cffafe",
      bgMid: "#e0e7ff",
      bgEnd: "#fae8ff",
      blob1: "rgba(6, 182, 212, 0.32)",
      blob2: "rgba(99, 102, 241, 0.26)",
      blob3: "rgba(217, 70, 239, 0.24)",
      accentFrom: "#0284c7",
      accentVia: "#4f46e5",
      accentTo: "#c026d3",
      accentSolid: "#0284c7",
      accentSoft: "rgba(2, 132, 199, 0.13)",
      accentBorder: "rgba(2, 132, 199, 0.32)",
      accentText: "#075985",
      spotPrism: "rgba(6, 182, 212, 0.2)",
      cardBase: "rgba(255, 255, 255, 0.66)",
      lightShadow: "rgba(2, 132, 199, 0.13)",
      chartStroke: "#0284C7",
      chartDot: "#C026D3",
    },
  },
  {
    id: 6,
    nameEn: "Oasis Sage",
    nameAr: "واحة الرمل الدافئ",
    swatch: "linear-gradient(135deg, #22c55e, #0d9488, #d97706)",
    dark: {
      bgPrimary: "#06120D",
      bgStart: "#052e16",
      bgMid: "#112a2e",
      bgEnd: "#292018",
      blob1: "rgba(34, 197, 94, 0.38)",
      blob2: "rgba(20, 184, 166, 0.30)",
      blob3: "rgba(245, 158, 11, 0.22)",
      accentFrom: "#22c55e",
      accentVia: "#14b8a6",
      accentTo: "#f59e0b",
      accentSolid: "#22c55e",
      accentSoft: "rgba(34, 197, 94, 0.20)",
      accentBorder: "rgba(74, 222, 128, 0.42)",
      accentText: "#bbf7d0",
      spotPrism: "rgba(74, 222, 128, 0.22)",
      cardBase: "rgba(255, 255, 255, 0.06)",
      chartStroke: "#4ADE80",
      chartDot: "#FBBF24",
    },
    light: {
      bgPrimary: "#F0FDF4",
      bgStart: "#dcfce7",
      bgMid: "#ccfbf1",
      bgEnd: "#fef3c7",
      blob1: "rgba(34, 197, 94, 0.30)",
      blob2: "rgba(20, 184, 166, 0.26)",
      blob3: "rgba(245, 158, 11, 0.24)",
      accentFrom: "#16a34a",
      accentVia: "#0d9488",
      accentTo: "#d97706",
      accentSolid: "#16a34a",
      accentSoft: "rgba(22, 163, 74, 0.13)",
      accentBorder: "rgba(22, 163, 74, 0.32)",
      accentText: "#166534",
      spotPrism: "rgba(34, 197, 94, 0.18)",
      cardBase: "rgba(255, 255, 255, 0.68)",
      lightShadow: "rgba(22, 163, 74, 0.12)",
      chartStroke: "#16A34A",
      chartDot: "#D97706",
    },
  },
  {
    id: 7,
    nameEn: "Celestial Plum",
    nameAr: "خزامى الشفق الدافئ",
    swatch: "linear-gradient(135deg, #8b5cf6, #3b82f6, #fb923c)",
    dark: {
      bgPrimary: "#0E0B1A",
      bgStart: "#2e1065",
      bgMid: "#1e1b4b",
      bgEnd: "#431407",
      blob1: "rgba(167, 139, 250, 0.40)",
      blob2: "rgba(96, 165, 250, 0.30)",
      blob3: "rgba(251, 146, 60, 0.26)",
      accentFrom: "#8b5cf6",
      accentVia: "#3b82f6",
      accentTo: "#fb923c",
      accentSolid: "#8b5cf6",
      accentSoft: "rgba(139, 92, 246, 0.22)",
      accentBorder: "rgba(167, 139, 250, 0.44)",
      accentText: "#ddd6fe",
      spotPrism: "rgba(251, 146, 60, 0.22)",
      cardBase: "rgba(255, 255, 255, 0.068)",
      chartStroke: "#A78BFA",
      chartDot: "#FB923C",
    },
    light: {
      bgPrimary: "#FAF5FF",
      bgStart: "#f3e8ff",
      bgMid: "#dbeafe",
      bgEnd: "#ffedd5",
      blob1: "rgba(168, 85, 247, 0.28)",
      blob2: "rgba(59, 130, 246, 0.26)",
      blob3: "rgba(251, 146, 60, 0.26)",
      accentFrom: "#7c3aed",
      accentVia: "#2563eb",
      accentTo: "#ea580c",
      accentSolid: "#7c3aed",
      accentSoft: "rgba(124, 58, 237, 0.12)",
      accentBorder: "rgba(124, 58, 237, 0.3)",
      accentText: "#5b21b6",
      spotPrism: "rgba(168, 85, 247, 0.16)",
      cardBase: "rgba(255, 255, 255, 0.68)",
      lightShadow: "rgba(124, 58, 237, 0.12)",
      chartStroke: "#7C3AED",
      chartDot: "#EA580C",
    },
  },
  {
    id: 8,
    nameEn: "Obsidian Pearl",
    nameAr: "أوبسيديان لؤلؤي",
    swatch: "linear-gradient(135deg, #334155, #818cf8, #f472b6)",
    dark: {
      bgPrimary: "#09090D",
      bgStart: "#09090b",
      bgMid: "#18181b",
      bgEnd: "#1e1b4b",
      blob1: "rgba(148, 163, 184, 0.26)",
      blob2: "rgba(129, 140, 248, 0.26)",
      blob3: "rgba(244, 114, 182, 0.20)",
      accentFrom: "#6366f1",
      accentVia: "#a855f7",
      accentTo: "#ec4899",
      accentSolid: "#6366f1",
      accentSoft: "rgba(129, 140, 248, 0.22)",
      accentBorder: "rgba(165, 180, 252, 0.4)",
      accentText: "#e0e7ff",
      spotPrism: "rgba(255, 255, 255, 0.22)",
      cardBase: "rgba(255, 255, 255, 0.055)",
      chartStroke: "#94A3B8",
      chartDot: "#818CF8",
    },
    light: {
      bgPrimary: "#F1F5F9",
      bgStart: "#e2e8f0",
      bgMid: "#ede9fe",
      bgEnd: "#fce7f3",
      blob1: "rgba(100, 116, 139, 0.24)",
      blob2: "rgba(99, 102, 241, 0.24)",
      blob3: "rgba(236, 72, 153, 0.2)",
      accentFrom: "#334155",
      accentVia: "#4f46e5",
      accentTo: "#db2777",
      accentSolid: "#334155",
      accentSoft: "rgba(51, 65, 85, 0.12)",
      accentBorder: "rgba(51, 65, 85, 0.28)",
      accentText: "#1e293b",
      spotPrism: "rgba(99, 102, 241, 0.16)",
      cardBase: "rgba(255, 255, 255, 0.72)",
      lightShadow: "rgba(51, 65, 85, 0.12)",
      chartStroke: "#475569",
      chartDot: "#4F46E5",
    },
  },
];

export const MOOD_AURA_BLOBS: Record<MoodType, { color: string; blob: string }> = {
  Happy: { color: "#4ADE80", blob: "rgba(74, 222, 128, 0.44)" },
  Calm: { color: "#60A5FA", blob: "rgba(96, 165, 250, 0.44)" },
  Tired: { color: "#A78BFA", blob: "rgba(167, 139, 250, 0.44)" },
  Sad: { color: "#818CF8", blob: "rgba(129, 140, 248, 0.44)" },
  Frustrated: { color: "#F87171", blob: "rgba(248, 113, 113, 0.44)" },
};

export interface AppearanceState {
  theme: "dark" | "light";
  paletteId: number;
  moodStyle: MoodButtonStyle;
  spotlightStyle: SpotlightStyle;
  moodReactive: boolean;
}

export function getPaletteById(id: number): ThemePalette {
  return PALETTES.find((p) => p.id === id) || PALETTES[0];
}

export function getStoredAppearance(): AppearanceState {
  if (typeof window === "undefined") {
    return {
      theme: "light",
      paletteId: DEFAULT_PALETTE_ID,
      moodStyle: DEFAULT_MOOD_STYLE,
      spotlightStyle: DEFAULT_SPOTLIGHT_STYLE,
      moodReactive: true,
    };
  }

  const rawTheme = localStorage.getItem("moodflow-theme");
  const storedTheme = rawTheme === "dark" ? "dark" : "light";
  const rawPal = Number(localStorage.getItem(PALETTE_STORAGE_KEY) || DEFAULT_PALETTE_ID);
  const paletteId = PALETTES.some((p) => p.id === rawPal) ? rawPal : DEFAULT_PALETTE_ID;

  // Option A (Curated Flagship): Lock Hybrid Orb-Keycaps & Crystal Pearl Spotlight as signature identity
  const moodStyle: MoodButtonStyle = "hybrid";
  const spotlightStyle: SpotlightStyle = "classic";

  const rawReactive = localStorage.getItem(MOOD_REACTIVE_STORAGE_KEY);
  // Automatic Mode-Aware Aura Rule: OFF in Dark Mode, ON in Light Mode by default
  const moodReactive =
    rawReactive === "true"
      ? true
      : rawReactive === "false"
      ? false
      : storedTheme === "light";

  return {
    theme: storedTheme,
    paletteId,
    moodStyle,
    spotlightStyle,
    moodReactive,
  };
}

export function dispatchAppearanceChange(activeMood?: MoodType | null): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent("moodflow-appearance-change", {
      detail: { activeMood: activeMood ?? null },
    })
  );
}

export function setStoredPaletteId(paletteId: number): void {
  if (typeof window === "undefined") return;
  const valid = PALETTES.some((p) => p.id === paletteId) ? paletteId : DEFAULT_PALETTE_ID;
  localStorage.setItem(PALETTE_STORAGE_KEY, String(valid));
  applyAppearanceTokens({ ...getStoredAppearance(), paletteId: valid });
  dispatchAppearanceChange();
}

export function setStoredMoodStyle(style: MoodButtonStyle): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(MOOD_STYLE_STORAGE_KEY, style);
  dispatchAppearanceChange();
}

export function setStoredSpotlightStyle(style: SpotlightStyle): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(SPOTLIGHT_STORAGE_KEY, style);
  applyAppearanceTokens({ ...getStoredAppearance(), spotlightStyle: style });
  dispatchAppearanceChange();
}

export function setStoredMoodReactive(enabled: boolean): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(MOOD_REACTIVE_STORAGE_KEY, enabled ? "true" : "false");
  applyAppearanceTokens({ ...getStoredAppearance(), moodReactive: enabled });
  dispatchAppearanceChange();
}

export function applyAppearanceTokens(
  appearance: AppearanceState,
  activeMood?: MoodType | null
): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  const isLight = appearance.theme === "light";
  const pal = getPaletteById(appearance.paletteId);
  const cfg = isLight ? pal.light : pal.dark;
  const moodAura = activeMood ? MOOD_AURA_BLOBS[activeMood] : null;

  root.classList.toggle("light", isLight);
  root.classList.toggle("dark", !isLight);

  if (pal.scenicKey) {
    root.setAttribute("data-scenic", pal.scenicKey);
  } else {
    root.removeAttribute("data-scenic");
  }

  const isCoastalLight = pal.scenicKey === "sunlit-terrace" && isLight;
  const isCloudArchesLight = pal.scenicKey === "cloud-arches" && isLight;
  const isNileLight =
    (pal.scenicKey === "nile-canal" || pal.scenicKey === "nile-canal-ambient") &&
    isLight;
  const isOliveLight =
    (pal.scenicKey === "olive-terrace" ||
      pal.scenicKey === "olive-terrace-ambient") &&
    isLight;
  const isCourtyardLight =
    (pal.scenicKey === "mashrabiya-arcade" ||
      pal.scenicKey === "triple-arches") &&
    isLight;

  root.style.setProperty("--bg-primary", cfg.bgPrimary);
  root.style.setProperty("--bg-card-base", cfg.cardBase);
  root.style.setProperty(
    "--text-primary",
    isCourtyardLight
      ? "#231c14"
      : isNileLight
      ? "#162d2a"
      : isOliveLight
      ? "#232a20"
      : isCloudArchesLight
      ? "#1b2e3a"
      : isCoastalLight
      ? "#0f3142"
      : isLight
      ? "#0F172A"
      : "#FFFFFF"
  );
  root.style.setProperty(
    "--text-secondary",
    isCourtyardLight
      ? "#524436"
      : isNileLight
      ? "#32524d"
      : isOliveLight
      ? "#44503e"
      : isCloudArchesLight
      ? "#3b5566"
      : isCoastalLight
      ? "#2a5366"
      : isLight
      ? "#334155"
      : "rgba(255, 255, 255, 0.72)"
  );
  root.style.setProperty(
    "--text-tertiary",
    isCourtyardLight
      ? "#756555"
      : isNileLight
      ? "#52716b"
      : isOliveLight
      ? "#63705b"
      : isCloudArchesLight
      ? "#5d7686"
      : isCoastalLight
      ? "#4b7283"
      : isLight
      ? "#64748B"
      : "rgba(255, 255, 255, 0.50)"
  );
  root.style.setProperty(
    "--border-color",
    isCourtyardLight || isNileLight || isOliveLight
      ? "rgba(255, 252, 246, 0.94)"
      : isCloudArchesLight || isCoastalLight
      ? "rgba(255, 255, 255, 0.94)"
      : isLight
      ? "rgba(255, 255, 255, 0.90)"
      : "rgba(255, 255, 255, 0.22)"
  );

  root.style.setProperty("--bg-gradient-start", cfg.bgStart);
  root.style.setProperty("--bg-gradient-mid", cfg.bgMid);
  root.style.setProperty("--bg-gradient-end", cfg.bgEnd);

  root.style.setProperty(
    "--blob-1",
    appearance.moodReactive && moodAura ? moodAura.blob : cfg.blob1
  );
  root.style.setProperty("--blob-2", cfg.blob2);
  root.style.setProperty("--blob-3", cfg.blob3);

  root.style.setProperty("--accent-from", cfg.accentFrom);
  root.style.setProperty("--accent-via", cfg.accentVia);
  root.style.setProperty("--accent-to", cfg.accentTo);
  root.style.setProperty("--accent-solid", cfg.accentSolid);
  root.style.setProperty("--accent-soft", cfg.accentSoft);
  root.style.setProperty("--accent-border", cfg.accentBorder);
  root.style.setProperty("--accent-text", cfg.accentText);
  root.style.setProperty("--chart-stroke", cfg.chartStroke);
  root.style.setProperty("--chart-dot", cfg.chartDot);

  const spotVal =
    appearance.spotlightStyle === "classic"
      ? isLight
        ? "rgba(255, 255, 255, 0.96)"
        : "rgba(255, 255, 255, 0.18)"
      : cfg.spotPrism;
  root.style.setProperty("--spotlight-color", spotVal);

  root.style.setProperty(
    "--card-shadow",
    isLight
      ? `0 18px 40px -10px ${cfg.lightShadow || "rgba(29, 78, 216, 0.12)"}`
      : "0 24px 48px -12px rgba(0, 0, 0, 0.50)"
  );
  root.style.setProperty(
    "--well-bg",
    isLight ? "rgba(15, 23, 42, 0.055)" : "rgba(8, 10, 20, 0.42)"
  );
  root.style.setProperty(
    "--well-border",
    isLight ? "rgba(15, 23, 42, 0.10)" : "rgba(255, 255, 255, 0.14)"
  );
  root.style.setProperty("--mood-glow", moodAura ? moodAura.blob : cfg.accentSoft);
}
