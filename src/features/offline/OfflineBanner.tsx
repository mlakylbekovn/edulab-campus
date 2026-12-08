"use client";
import { WifiOff } from "lucide-react";
import { useSyncExternalStore } from "react";
import { useT } from "@/lib/i18n/client";

function subscribe(cb: () => void) {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
}

export function useOnline() {
  return useSyncExternalStore(
    subscribe,
    () => navigator.onLine,
    () => true,
  );
}

export function OfflineBanner() {
  const online = useOnline();
  const { t } = useT();
  return (
    <div role="status" aria-live="polite">
      {!online && (
        <div className="flex items-start gap-2 border-b-2 border-warning bg-surface-2 px-4 py-2 text-sm font-semibold">
          <WifiOff aria-hidden="true" size={18} className="mt-0.5 shrink-0 text-warning" />
          <span>{t("common.offline")}</span>
        </div>
      )}
    </div>
  );
}
