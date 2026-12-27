import type { MoodEntry } from "@/types/mood";

export function sanitizeCsvCell(value: string): string {
  const escaped = String(value ?? "").replace(/"/g, '""');
  const safe = /^[=+\-@\t\r]/.test(escaped) ? `'${escaped}` : escaped;
  return `"${safe}"`;
}

export function buildJsonExport(entries: MoodEntry[]): {
  content: string;
  mimeType: string;
} {
  return {
    content: JSON.stringify(entries, null, 2),
    mimeType: "application/json",
  };
}

export function buildCsvExport(entries: MoodEntry[]): {
  content: string;
  mimeType: string;
} {
  const headers = [
    "Date",
    "Time",
    "Mood",
    "Intensity",
    "Text",
    "Tags",
    "Sentiment Score",
  ];
  const rows = entries.map((e) => [
    e.date,
    e.time,
    e.mood,
    String(e.intensity ?? 50),
    sanitizeCsvCell(e.text || ""),
    sanitizeCsvCell((e.tags || []).join("; ")),
    String(e.sentiment?.score ?? ""),
  ]);
  return {
    content:
      "\uFEFF" +
      [headers.join(","), ...rows.map((r) => r.join(","))].join("\n"),
    mimeType: "text/csv;charset=utf-8;",
  };
}
