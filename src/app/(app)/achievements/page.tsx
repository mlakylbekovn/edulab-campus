import type { Metadata } from "next";
import { desc, eq } from "drizzle-orm";
import { Award, Lock } from "lucide-react";
import { ACHIEVEMENTS } from "@/features/learning/server/achievements";
import { getLearningStats, getPointTotals } from "@/features/learning/server/points";
import { requireUser } from "@/lib/auth/session";
import { db, schema } from "@/lib/db";
import { formatDateTime, formatNumber } from "@/lib/i18n/format";
import { getT } from "@/lib/i18n/server";
import type { TKey } from "@/lib/i18n/translate";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t("ach.title") };
}

export default async function AchievementsPage() {
  const user = await requireUser();
  const { t, locale } = await getT();
  const [totals, stats, unlocked, history, [profile]] = await Promise.all([
    getPointTotals(user.id),
    getLearningStats(user.id),
    db.select().from(schema.userAchievements).where(eq(schema.userAchievements.userId, user.id)),
    db.select().from(schema.pointEvents).where(eq(schema.pointEvents.userId, user.id)).orderBy(desc(schema.pointEvents.createdAt)).limit(30),
    db.select({ tz: schema.learnerProfiles.timeZone }).from(schema.learnerProfiles).where(eq(schema.learnerProfiles.userId, user.id)).limit(1),
  ]);
  const tz = profile?.tz ?? "Asia/Almaty";
  const summary = [
    { label: t("ach.total"), value: totals.total },
    { label: t("ach.month"), value: totals.month },
    { label: t("ach.lessons"), value: stats.completed },
    { label: t("ach.mastered"), value: stats.mastered },
  ];
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-extrabold">{t("ach.title")}</h1>
      <dl className="hero grid grid-cols-2 gap-x-4 gap-y-5 p-5 sm:grid-cols-4 sm:p-7">
        {summary.map((s) => (
          <div key={s.label}>
            <dt className="text-sm text-muted">{s.label}</dt>
            <dd className="text-4xl font-extrabold leading-tight">{formatNumber(locale, s.value)}</dd>
          </div>
        ))}
      </dl>
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {ACHIEVEMENTS.map((code) => {
          const u = unlocked.find((x) => x.code === code);
          return (
            <li key={code} className="card flex gap-4 p-4">
              <span aria-hidden="true" className={`medal ${u ? "medal-on" : ""}`}>
                {u ? <Award size={26} /> : <Lock size={22} />}
              </span>
              <div>
                <h2 className="font-bold">{t(`ach.${code}.name` as TKey)}</h2>
                <p className={u ? "font-semibold text-success" : "text-muted"}>
                  {u ? `${t("ach.unlocked")} · ${formatDateTime(locale, u.unlockedAt, tz)}` : t("ach.locked")}
                </p>
                <p className="text-sm text-muted">{t("ach.howTo", { how: t(`ach.${code}.how` as TKey) })}</p>
              </div>
            </li>
          );
        })}
      </ul>
      <section aria-labelledby="history" className="card p-4">
        <h2 id="history" className="text-lg font-bold">
          {t("ach.history")}
        </h2>
        {history.length === 0 ? (
          <p className="text-muted">{t("ach.noPoints")}</p>
        ) : (
          <table className="mt-2 w-full text-left">
            <caption className="sr-only">{t("ach.history")}</caption>
            <thead>
              <tr className="border-b border-border">
                <th scope="col" className="py-1">
                  {t("ach.reasonCol")}
                </th>
                <th scope="col" className="py-1 text-right">
                  {t("home.stats.points")}
                </th>
              </tr>
            </thead>
            <tbody>
              {history.map((h) => (
                <tr key={h.id} className="border-b border-line">
                  <td className="py-2">
                    {t(`ach.reason.${h.reason}` as TKey)}
                    <span className="block text-xs text-muted">{formatDateTime(locale, h.createdAt, tz)}</span>
                  </td>
                  <td className="py-2 text-right font-semibold">+{h.points}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
