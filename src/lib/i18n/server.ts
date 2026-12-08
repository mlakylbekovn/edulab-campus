import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import { defaultLocale, isLocale, LOCALE_COOKIE, type Locale } from "./config";
import { getDictionary, makeT } from "./translate";

export const getLocale = cache(async (): Promise<Locale> => {
  const store = await cookies();
  const v = store.get(LOCALE_COOKIE)?.value;
  return isLocale(v) ? v : defaultLocale;
});

/** Translation function for Server Components, route handlers and server actions. */
export async function getT() {
  const locale = await getLocale();
  return { t: makeT(getDictionary(locale)), locale };
}
