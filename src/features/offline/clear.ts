"use client";

/** Cache names used for downloaded lesson packages. Personal: always cleared on sign-out. */
export const PACKAGE_CACHE_PREFIX = "edulab-pkg-";

export async function clearPersonalCaches() {
  try {
    if ("caches" in window) {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k.startsWith(PACKAGE_CACHE_PREFIX) || k.startsWith("edulab-pages-")).map((k) => caches.delete(k)));
    }
    sessionStorage.clear();
    navigator.serviceWorker?.controller?.postMessage({ type: "CLEAR_PERSONAL" });
  } catch {
    /* best effort */
  }
}
