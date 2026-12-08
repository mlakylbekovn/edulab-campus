export const locales = ["kk", "ru", "en"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "kk";
export const LOCALE_COOKIE = "edulab_locale";

export const localeLabels: Record<Locale, { short: string; native: string; bcp47: string }> = {
  kk: { short: "ҚАЗ", native: "Қазақша", bcp47: "kk-KZ" },
  en: { short: "ENG", native: "English", bcp47: "en" },
  ru: { short: "РУС", native: "Русский", bcp47: "ru-RU" },
};

export function isLocale(v: unknown): v is Locale {
  return typeof v === "string" && (locales as readonly string[]).includes(v);
}
