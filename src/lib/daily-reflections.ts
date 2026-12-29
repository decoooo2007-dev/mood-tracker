import quranVerses from "./quran-verses.json";

export type ReflectionCategory = "all" | "spiritual" | "everyday";
export type ReflectionKind = "quran" | "hadith" | "everyday";

export interface DailyReflectionItem {
  id: string;
  kind: ReflectionKind;
  category: "spiritual" | "everyday";
  textAr: string;
  textEn: string;
  sourceAr: string;
  sourceEn: string;
  verseKey?: string;
  uthmaniSha256?: string;
  corpusUrl?: string;
  hadithGradeAr?: string;
  hadithGradeEn?: string;
}

interface RawQuranVerse {
  id: string;
  verseKey: string;
  textAr: string;
  textEn: string;
  sourceAr: string;
  sourceEn: string;
  uthmaniSha256: string;
  corpusUrl: string;
}

const VERIFIED_QURAN_ITEMS: DailyReflectionItem[] = (
  quranVerses as RawQuranVerse[]
).map((v) => ({
  id: v.id,
  kind: "quran",
  category: "spiritual",
  textAr: v.textAr,
  textEn: v.textEn,
  sourceAr: v.sourceAr,
  sourceEn: v.sourceEn,
  verseKey: v.verseKey,
  uthmaniSha256: v.uthmaniSha256,
  corpusUrl: v.corpusUrl,
}));

const VERIFIED_HADITH_ITEMS: DailyReflectionItem[] = [
  {
    id: "hadith-muslim-2999",
    kind: "hadith",
    category: "spiritual",
    textAr:
      "عَجَبًا لِأَمْرِ الْمُؤْمِنِ، إِنَّ أَمْرَهُ كُلَّهُ خَيْرٌ، وَلَيْسَ ذَاكَ لِأَحَدٍ إِلَّا لِلْمُؤْمِنِ؛ إِنْ أَصَابَتْهُ سَرَّاءُ شَكَرَ فَكَانَ خَيْرًا لَهُ، وَإِنْ أَصَابَتْهُ ضَرَّاءُ صَبَرَ فَكَانَ خَيْرًا لَهُ",
    textEn:
      "Wondrous is the affair of the believer, for all of it is good, and that is for no one except the believer. If prosperity touches him, he gives thanks and it is good for him; and if adversity touches him, he is patient and it is good for him.",
    sourceAr: "صحيح مسلم — حديث صهيب",
    sourceEn: "Sahih Muslim (2999)",
    hadithGradeAr: "صحيح",
    hadithGradeEn: "Sahih",
  },
  {
    id: "hadith-bukhari-5641",
    kind: "hadith",
    category: "spiritual",
    textAr:
      "مَا يُصِيبُ الْمُسْلِمَ مِنْ نَصَبٍ، وَلَا وَصَبٍ، وَلَا هَمٍّ، وَلَا حُزْنٍ، وَلَا أَذًى، وَلَا غَمٍّ، حَتَّى الشَّوْكَةِ يُشَاكُهَا، إِلَّا كَفَّرَ اللَّهُ بِهَا مِنْ خَطَايَاهُ",
    textEn:
      "No fatigue, illness, anxiety, sorrow, harm, or distress befalls a Muslim—even the prick of a thorn—except that God expiates some of their sins by it.",
    sourceAr: "متفق عليه — البخاري ومسلم",
    sourceEn: "Sahih al-Bukhari (5641) & Muslim (2573)",
    hadithGradeAr: "متفق عليه",
    hadithGradeEn: "Agreed Upon (Sahih)",
  },
];

const EVERYDAY_REFLECTION_ITEMS: DailyReflectionItem[] = [
  {
    id: "everyday-detail",
    kind: "everyday",
    category: "everyday",
    textAr: "ما التفصيل الهادئ الذي لطّف إيقاع يومك اليوم؟",
    textEn: "What quiet detail softened your pace today?",
    sourceAr: "تأمل يومي",
    sourceEn: "Daily Prompt",
  },
  {
    id: "everyday-anchor",
    kind: "everyday",
    category: "everyday",
    textAr: "أي مرساة صغيرة أبقت انتباهك متزنًا هذا الصباح؟",
    textEn: "Which small anchor kept your attention grounded this morning?",
    sourceAr: "تأمل يومي",
    sourceEn: "Daily Prompt",
  },
  {
    id: "everyday-patience",
    kind: "everyday",
    category: "everyday",
    textAr: "ما الذي يمكنه الانتظار بصبر حتى الغد دون أن يمسّ هدوءك؟",
    textEn: "What can wait patiently until tomorrow without costing your peace?",
    sourceAr: "تأمل يومي",
    sourceEn: "Daily Prompt",
  },
  {
    id: "everyday-shade",
    kind: "everyday",
    category: "everyday",
    textAr: "من أو ماذا منحك لحظة طمأنينة وظلّ اليوم؟",
    textEn: "Who or what offered you a moment of shade today?",
    sourceAr: "تأمل يومي",
    sourceEn: "Daily Prompt",
  },
  {
    id: "everyday-body",
    kind: "everyday",
    category: "everyday",
    textAr: "أين تشعر بالسكينة تستقر بسهولة في جسدك الآن؟",
    textEn: "Where in your body does calm sit most easily right now?",
    sourceAr: "تأمل يومي",
    sourceEn: "Daily Prompt",
  },
  {
    id: "everyday-light",
    kind: "everyday",
    category: "everyday",
    textAr: "صف لحظة بسيطة شعرت فيها بأنك غير مستعجل اليوم.",
    textEn: "Describe one unhurried moment from your day.",
    sourceAr: "تأمل يومي",
    sourceEn: "Daily Prompt",
  },
];

// Interleave spiritual and everyday entries so "All" provides balanced variety
export const DAILY_REFLECTIONS: DailyReflectionItem[] = [
  VERIFIED_QURAN_ITEMS[0],
  EVERYDAY_REFLECTION_ITEMS[0],
  VERIFIED_HADITH_ITEMS[0],
  EVERYDAY_REFLECTION_ITEMS[1],
  VERIFIED_QURAN_ITEMS[1],
  EVERYDAY_REFLECTION_ITEMS[2],
  VERIFIED_QURAN_ITEMS[3],
  EVERYDAY_REFLECTION_ITEMS[3],
  VERIFIED_HADITH_ITEMS[1],
  EVERYDAY_REFLECTION_ITEMS[4],
  VERIFIED_QURAN_ITEMS[4],
  EVERYDAY_REFLECTION_ITEMS[5],
  VERIFIED_QURAN_ITEMS[2],
  VERIFIED_QURAN_ITEMS[5],
].filter((item): item is DailyReflectionItem => Boolean(item));

export function getReflectionsByCategory(
  category: ReflectionCategory
): DailyReflectionItem[] {
  if (category === "all") return DAILY_REFLECTIONS;
  return DAILY_REFLECTIONS.filter((item) => item.category === category);
}

export function formatReflectionForNote(
  item: DailyReflectionItem,
  locale: "en" | "ar"
): string {
  if (item.kind === "quran") {
    return locale === "ar"
      ? `\uFD3F${item.textAr}\uFD3E — ${item.sourceAr}`
      : `\u201C${item.textEn}\u201D — ${item.sourceEn}`;
  }
  if (item.kind === "hadith") {
    return locale === "ar"
      ? `«${item.textAr}» — ${item.sourceAr}`
      : `\u201C${item.textEn}\u201D — ${item.sourceEn}`;
  }
  return locale === "ar" ? `${item.textAr} ` : `${item.textEn} `;
}
