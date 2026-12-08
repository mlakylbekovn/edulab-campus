"use client";
import { useState } from "react";
import { useT } from "@/lib/i18n/client";
import { clearPersonalCaches } from "./clear";

export function ClearDownloadsButton() {
  const { t } = useT();
  const [done, setDone] = useState(false);
  return (
    <div>
      <button
        type="button"
        className="btn btn-danger"
        onClick={async () => {
          await clearPersonalCaches();
          setDone(true);
          window.dispatchEvent(new Event("edulab:packages-changed"));
        }}
      >
        {t("profile.clearDownloads")}
      </button>
      <p role="status" className="mt-1 text-sm text-success">
        {done ? t("profile.cleared") : ""}
      </p>
    </div>
  );
}
