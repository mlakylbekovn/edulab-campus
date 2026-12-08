"use client";
import dynamic from "next/dynamic";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useT } from "@/lib/i18n/client";
import { hasWebGL } from "@/features/lab/webgl";
import type { BuildingId } from "./buildings";

const Campus3D = dynamic(() => import("./Campus3D").then((m) => m.Campus3D), { ssr: false });
const noop = () => () => {};

/** Optional 3D overview (loaded only on request). The building list below is the primary, equal path. */
export function CampusOverview({ active, names }: { active: BuildingId | null; names: Record<BuildingId, string> }) {
  const { t } = useT();
  const webgl = useSyncExternalStore(noop, hasWebGL, () => true);
  const [open, setOpen] = useState(false);

  // Deep link /campus?enter=lab: move focus to the room so keyboard and screen-reader users land there.
  useEffect(() => {
    if (active) (document.querySelector("[data-autofocus]") as HTMLElement | null)?.focus();
  }, [active]);

  return (
    <section aria-labelledby="campus-3d" className="card space-y-2 p-4">
      <h2 id="campus-3d" className="font-bold">
        {t("campus.view3d")}
      </h2>
      {!webgl ? (
        <p className="text-sm">{t("lab.noWebgl")}</p>
      ) : (
        <>
          <button type="button" className="btn btn-sm btn-secondary" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
            {open ? t("campus.close3d") : t("campus.open3d")}
          </button>
          <p className="text-sm text-muted">{t("lab.load3dNote")}</p>
          {open && <Campus3D active={active} names={names} />}
        </>
      )}
    </section>
  );
}
