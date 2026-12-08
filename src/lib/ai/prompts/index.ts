import type { Locale } from "@/lib/i18n/config";
import { en } from "./en";
import { kk } from "./kk";
import { ru } from "./ru";

export const prompts: Record<Locale, { tutorBase: string; languageName: string }> = { kk, ru, en };
