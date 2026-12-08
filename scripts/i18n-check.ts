/**
 * Fails when a locale is missing a key that another locale has, when a value is empty,
 * or when interpolation placeholders differ between locales.
 */
import dictionary from "../src/lib/i18n/dictionary.json";

type Dict = Record<string, string>;
const dicts = dictionary as Record<string, Dict>;
const locales = Object.keys(dicts);
const allKeys = new Set(locales.flatMap((l) => Object.keys(dicts[l])));
const errors: string[] = [];
const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(",");

for (const key of allKeys) {
  for (const l of locales) {
    const v = dicts[l][key];
    if (v === undefined) errors.push(`[${l}] missing key: ${key}`);
    else if (!v.trim()) errors.push(`[${l}] empty value: ${key}`);
  }
  const ph = new Set(locales.filter((l) => dicts[l][key] !== undefined).map((l) => placeholders(dicts[l][key])));
  if (ph.size > 1) errors.push(`placeholder mismatch: ${key}`);
}

if (errors.length) {
  console.error(errors.join("\n"));
  console.error(`\ni18n:check failed with ${errors.length} problem(s).`);
  process.exit(1);
}
console.log(`i18n:check ok — ${allKeys.size} keys × ${locales.length} locales`);
