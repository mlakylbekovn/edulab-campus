import { localeLabels, type Locale } from "./config";

export function formatNumber(locale: Locale, n: number) {
  return new Intl.NumberFormat(localeLabels[locale].bcp47).format(n);
}

const durationUnits: Record<Locale, { h: string; m: string }> = {
  kk: { h: "сағ", m: "мин" },
  ru: { h: "ч", m: "мин" },
  en: { h: "h", m: "min" },
};

/** 80 → "1 сағ 20 мин" / "1 h 20 min" / "1 ч 20 мин" */
export function formatDuration(locale: Locale, minutes: number) {
  const u = durationUnits[locale];
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} ${u.m}`;
  if (m === 0) return `${h} ${u.h}`;
  return `${h} ${u.h} ${m} ${u.m}`;
}

export function formatDateTime(locale: Locale, date: Date, timeZone: string) {
  try {
    return new Intl.DateTimeFormat(localeLabels[locale].bcp47, {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone,
    }).format(date);
  } catch {
    return date.toISOString();
  }
}

/** Hour of day in the user's time zone, for greetings and streaks. */
export function hourInZone(date: Date, timeZone: string) {
  try {
    return Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hour12: false, timeZone }).format(date)) % 24;
  } catch {
    return date.getUTCHours();
  }
}
