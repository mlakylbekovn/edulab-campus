import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { BUILDINGS, type BuildingId } from "@/features/campus/buildings";
import { CampusOverview } from "@/features/campus/CampusOverview";
import { resolveHotspots, type Hotspot } from "@/features/campus/server";
import type { RoomSpot } from "@/features/campus/scene/Rooms";
import { requireUser } from "@/lib/auth/session";
import { getT } from "@/lib/i18n/server";
import type { TKey } from "@/lib/i18n/translate";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t("campus.title") };
}

export default async function CampusPage({ searchParams }: { searchParams: Promise<{ enter?: string; view?: string }> }) {
  const user = await requireUser();
  const { t, locale } = await getT();
  const { enter, view } = await searchParams;
  const active = BUILDINGS.find((b) => b.id === enter)?.id ?? null;
  const hotspots = await resolveHotspots(user, locale);
  const spotLabel = (h: Hotspot) =>
    h.key === "shelf" ? t("hs.shelf", { subject: t(`subject.${h.subject}` as TKey) }) : h.key === "board" ? t("hs.board") : h.key === "atom" ? t("hs.atom") : t("hs.hologram");
  const rooms = Object.fromEntries(
    BUILDINGS.map((b) => [b.id, (hotspots[b.id] ?? []).map((h) => ({ label: spotLabel(h) + (h.detail ? `: ${h.detail}` : ""), href: h.href }))]),
  ) as Record<BuildingId, RoomSpot[]>;

  return (
    <div className="space-y-5">
      <h1 className="text-3xl font-extrabold">{t("campus.title")}</h1>
      <p className="prose-read text-muted">{t("campus.intro")}</p>

      <CampusOverview
        active={active}
        names={Object.fromEntries(BUILDINGS.map((b) => [b.id, t(`bld.${b.id}` as TKey)])) as Record<BuildingId, string>}
        rooms={rooms}
        view3d={view === "3d"}
      />

      <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {BUILDINGS.map((b) => {
          const isActive = active === b.id;
          const hs = hotspots[b.id];
          return (
            <li key={b.id} id={`bld-${b.id}`} className={`card flex flex-col overflow-hidden ${isActive ? "border-accent" : ""}`}>
              <Image src={`/images/room-${b.id}.webp`} alt="" width={800} height={434} className="photo cover !h-auto aspect-[16/9]" />
              <div className="p-4">
              <h2 className="text-xl font-bold">
                {isActive ? (
                  <span tabIndex={-1} data-autofocus>
                    {t(`bld.${b.id}` as TKey)}
                  </span>
                ) : (
                  t(`bld.${b.id}` as TKey)
                )}
              </h2>
              <p className="text-muted">{t(`bld.${b.id}.desc` as TKey)}</p>
              {!b.interior && <p className="mt-1 text-sm">{t("campus.infoOnly")}</p>}
              {b.interior && !isActive && (
                <Link href={`/campus?enter=${b.id}#bld-${b.id}`} className="btn btn-sm btn-secondary mt-2" aria-label={`${t("campus.enter")}: ${t(`bld.${b.id}` as TKey)}`}>
                  {t("campus.enter")}
                </Link>
              )}
              {b.interior && isActive && (
                <div className="mt-2">
                  <h3 className="font-semibold">{t("campus.hotspots")}</h3>
                  <ul className="mt-1 space-y-2">
                    {hs.map((h, i) => {
                      const label = spotLabel(h);
                      return (
                        <li key={i}>
                          {h.href ? (
                            <Link href={h.href} className="btn btn-sm btn-primary">
                              {label}
                              {h.detail ? `: ${h.detail}` : ""}
                            </Link>
                          ) : (
                            <p className="text-sm">
                              {label} — {t("campus.missing", { reason: t(`campus.${h.missing}` as TKey) })}
                            </p>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
