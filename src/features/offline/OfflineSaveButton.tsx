"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { CloudDownload, RefreshCw, Trash2 } from "lucide-react";
import { useT } from "@/lib/i18n/client";
import { localeLabels } from "@/lib/i18n/config";
import { useOnline } from "./OfflineBanner";
import { deletePackage, formatBytes, getPackage, remoteVersion, savePackage, supported, type OfflinePackage } from "./packages";

export function OfflineSaveButton({ courseSlug, userId, lessonCount }: { courseSlug: string; userId: string; lessonCount: number }) {
  const { t, locale } = useT();
  const online = useOnline();
  const [pkg, setPkg] = useState<OfflinePackage | null>(null);
  const [outdated, setOutdated] = useState(false);
  const [progress, setProgress] = useState<{ step: string; pct: number } | null>(null);
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [free, setFree] = useState<number | null>(null);
  const [ok, setOk] = useState<boolean | null>(null);

  useEffect(() => {
    let live = true;
    (async () => {
      const s = supported();
      if (!live) return;
      setOk(s);
      if (!s) return;
      const p = await getPackage(courseSlug);
      if (!live) return;
      setPkg(p);
      const est = await navigator.storage?.estimate?.().catch(() => null);
      if (live && est?.quota != null) setFree(est.quota - (est.usage ?? 0));
      if (p && navigator.onLine) {
        const v = await remoteVersion(courseSlug);
        if (live) setOutdated(!!v && v !== p.version);
      }
    })();
    return () => {
      live = false;
    };
  }, [courseSlug]);

  async function download() {
    setMsg(null);
    try {
      const p = await savePackage(userId, courseSlug, (step, pct) => setProgress({ step, pct }));
      setPkg(p);
      setOutdated(false);
      setMsg({ text: t("off.saved", { date: new Date(p.savedAt).toLocaleString(localeLabels[locale].bcp47), size: formatBytes(p.size, localeLabels[locale].bcp47), lang: localeLabels[p.locale].native }), ok: true });
    } catch {
      setMsg({ text: t("off.failed"), ok: false });
    } finally {
      setProgress(null);
    }
  }

  async function remove() {
    await deletePackage(userId, courseSlug);
    setPkg(null);
    setMsg({ text: t("off.deleted"), ok: true });
  }

  if (ok === null) return null;
  if (!ok) return <p className="mt-3 text-sm">{t("off.unsupported")}</p>;

  return (
    <div className="mt-3 space-y-2 border-t border-border pt-3">
      <h3 className="font-bold">{t("off.title")}</h3>
      <p className="text-sm">{t("off.contents", { n: lessonCount, lang: localeLabels[locale].native })}</p>
      {pkg && (
        <p className="text-sm font-semibold">
          {t("off.saved", { date: new Date(pkg.savedAt).toLocaleString(localeLabels[locale].bcp47), size: formatBytes(pkg.size, localeLabels[locale].bcp47), lang: localeLabels[pkg.locale].native })}
        </p>
      )}
      {outdated && <p className="text-sm font-semibold text-warning">{t("off.outdated")}</p>}
      {progress && (
        <div>
          <p className="text-sm">{t("off.downloading", { step: t(`off.step.${progress.step}` as "off.step.data") })}</p>
          <div role="progressbar" aria-label={t("off.title")} aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress.pct} className="h-3 overflow-hidden rounded-full border border-border bg-surface-2">
            <div className="h-full bg-accent" style={{ width: `${progress.pct}%` }} />
          </div>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {(!pkg || outdated) && (
          <button type="button" className="btn btn-sm btn-primary" onClick={download} disabled={!!progress || !online}>
            {pkg ? <RefreshCw aria-hidden="true" size={16} /> : <CloudDownload aria-hidden="true" size={16} />}
            {pkg ? t("off.update") : t("off.save")}
          </button>
        )}
        {pkg && (
          <>
            <Link href="/offline-library" className="btn btn-sm btn-secondary">
              {t("off.open")}
            </Link>
            <button type="button" className="btn btn-sm btn-danger" onClick={remove}>
              <Trash2 aria-hidden="true" size={16} /> {t("off.delete")}
            </button>
          </>
        )}
      </div>
      {free != null && <p className="text-xs text-muted">{t("off.space", { free: formatBytes(free, localeLabels[locale].bcp47) })}</p>}
      <p className="text-xs text-muted">{t("off.notEncrypted")}</p>
      <p role="status" className={`text-sm font-semibold ${msg?.ok === false ? "text-danger" : "text-success"}`}>
        {msg ? (msg.ok ? msg.text : `⚠ ${msg.text}`) : ""}
      </p>
    </div>
  );
}
