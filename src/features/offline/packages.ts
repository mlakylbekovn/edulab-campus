"use client";
import { PACKAGE_CACHE_PREFIX } from "./clear";

/** Shell cache name must match public/sw.js. */
const SHELL_CACHE = "edulab-shell-v1";
const STATIC_CACHE = "edulab-static-v1";
const READER = "/offline-library";

export type OfflineLesson = {
  id: string;
  position: number;
  contentLocale: "kk" | "ru" | "en";
  title: string;
  objective: string;
  plan: string[];
  sections: { heading: string; text: string }[];
  steps: string[];
  example: string;
  figures: { title: string; description: string }[];
  glossary: { term: string; definition: string }[];
};
export type OfflinePackage = {
  format: 1;
  slug: string;
  locale: "kk" | "ru" | "en";
  version: string;
  savedAt: string;
  size: number;
  course: { title: string; description: string };
  lessons: OfflineLesson[];
};

export const supported = () => typeof window !== "undefined" && "caches" in window && "serviceWorker" in navigator;
export const userCache = (uid: string) => `${PACKAGE_CACHE_PREFIX}${uid}`;
const keyFor = (slug: string) => `/__pkg/${slug}.json`;

/** Removes packages that belong to any other account on this device. */
export async function removeOtherUsers(uid: string) {
  if (!supported()) return;
  const keys = await caches.keys();
  await Promise.all(keys.filter((k) => k.startsWith(PACKAGE_CACHE_PREFIX) && k !== userCache(uid)).map((k) => caches.delete(k)));
}

/** Packages present on this device. Reads every package cache (after removeOtherUsers there is only one). */
export async function listPackages(): Promise<OfflinePackage[]> {
  if (!supported()) return [];
  const out: OfflinePackage[] = [];
  for (const name of (await caches.keys()).filter((k) => k.startsWith(PACKAGE_CACHE_PREFIX))) {
    const cache = await caches.open(name);
    for (const req of await cache.keys()) {
      const res = await cache.match(req);
      try {
        const p = (await res?.json()) as OfflinePackage;
        if (p?.format === 1) out.push(p);
      } catch {
        /* corrupt entry: ignore */
      }
    }
  }
  return out.sort((a, b) => a.course.title.localeCompare(b.course.title));
}

export async function getPackage(slug: string) {
  return (await listPackages()).find((p) => p.slug === slug) ?? null;
}

export async function deletePackage(uid: string, slug: string) {
  const cache = await caches.open(userCache(uid));
  await cache.delete(keyFor(slug));
}

/** Caches the reader page and the static files it needs, so it opens after a browser restart without network. */
async function cacheReaderShell(onBytes: (n: number) => void) {
  const shell = await caches.open(SHELL_CACHE);
  const statics = await caches.open(STATIC_CACHE);
  for (const page of [READER, "/offline"]) {
    const res = await fetch(page, { credentials: "same-origin", cache: "no-store" });
    if (!res.ok) throw new Error("shell");
    const html = await res.clone().text();
    onBytes(html.length);
    await shell.put(page, res);
    const assets = new Set<string>();
    for (const m of html.matchAll(/(?:src|href)="(\/(?:_next\/static|fonts|icons)\/[^"]+)"/g)) assets.add(m[1].replace(/&amp;/g, "&"));
    // CSS may reference fonts.
    for (const css of [...assets].filter((a) => a.endsWith(".css"))) {
      const r = await fetch(css);
      const text = await r.clone().text();
      for (const m of text.matchAll(/url\((\/fonts\/[^)]+)\)/g)) assets.add(m[1]);
    }
    for (const a of assets) {
      if (await statics.match(a)) continue;
      const r = await fetch(a);
      if (r.ok) {
        const b = await r.clone().arrayBuffer();
        onBytes(b.byteLength);
        await statics.put(a, r);
      }
    }
  }
}

/**
 * Explicit download. On any failure the partially written package is removed,
 * so an incomplete package is never shown as saved.
 */
export async function savePackage(uid: string, slug: string, onStep: (step: "data" | "shell" | "assets", pct: number) => void): Promise<OfflinePackage> {
  const cache = await caches.open(userCache(uid));
  try {
    onStep("data", 10);
    const res = await fetch(`/api/offline/course/${slug}`, { cache: "no-store" });
    if (!res.ok) throw new Error("data");
    const data = await res.json();
    let size = JSON.stringify(data).length;
    onStep("shell", 40);
    await cacheReaderShell((n) => (size += n));
    onStep("assets", 80);
    const pkg: OfflinePackage = { ...data, savedAt: new Date().toISOString(), size };
    await cache.put(keyFor(slug), new Response(JSON.stringify(pkg), { headers: { "Content-Type": "application/json" } }));
    // Verify the write before reporting success.
    if (!(await cache.match(keyFor(slug)))) throw new Error("verify");
    onStep("assets", 100);
    return pkg;
  } catch (e) {
    await cache.delete(keyFor(slug)).catch(() => {});
    throw e;
  }
}

export async function remoteVersion(slug: string): Promise<string | null> {
  try {
    const r = await fetch(`/api/offline/course/${slug}?meta=1`, { cache: "no-store" });
    return r.ok ? (await r.json()).version : null;
  } catch {
    return null;
  }
}

export function formatBytes(n: number, locale: string) {
  const units = ["B", "KB", "MB", "GB"];
  let i = 0;
  while (n >= 1024 && i < units.length - 1) {
    n /= 1024;
    i++;
  }
  return `${new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(n)} ${units[i]}`;
}
