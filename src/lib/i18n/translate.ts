import dictionary from "./dictionary.json";
import type { Locale } from "./config";

export type Dictionary = typeof dictionary.kk;
export type TKey = keyof Dictionary;
export type TParams = Record<string, string | number>;
export type TFunction = (key: TKey, params?: TParams) => string;

export function getDictionary(locale: Locale): Dictionary {
  return dictionary[locale] as Dictionary;
}

export function interpolate(template: string, params?: TParams) {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (_, k: string) => (k in params ? String(params[k]) : `{${k}}`));
}

export function makeT(dict: Dictionary): TFunction {
  return (key, params) => interpolate(dict[key] ?? (dictionary.kk as Dictionary)[key] ?? key, params);
}
