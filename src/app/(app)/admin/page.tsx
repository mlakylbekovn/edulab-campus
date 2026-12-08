import type { Metadata } from "next";
import { desc, eq } from "drizzle-orm";
import { ReviewApplicationForm } from "@/features/teacher/ReviewApplicationForm";
import { requireRole } from "@/lib/auth/session";
import { db, schema } from "@/lib/db";
import { formatDateTime } from "@/lib/i18n/format";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t("adm.title") };
}

export default async function AdminPage() {
  await requireRole("admin");
  const { t, locale } = await getT();
  const [pending, log] = await Promise.all([
    db
      .select({ p: schema.teacherProfiles, name: schema.user.name, email: schema.user.email })
      .from(schema.teacherProfiles)
      .innerJoin(schema.user, eq(schema.user.id, schema.teacherProfiles.userId))
      .where(eq(schema.teacherProfiles.status, "pending"))
      .orderBy(desc(schema.teacherProfiles.createdAt)),
    db
      .select({ l: schema.auditLogs, actor: schema.user.name })
      .from(schema.auditLogs)
      .leftJoin(schema.user, eq(schema.user.id, schema.auditLogs.actorId))
      .orderBy(desc(schema.auditLogs.createdAt))
      .limit(30),
  ]);
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold">{t("adm.title")}</h1>
      <section aria-labelledby="pending-h" className="space-y-3">
        <h2 id="pending-h" className="text-xl font-bold">
          {t("adm.pending")}
        </h2>
        <p className="text-sm text-muted">{t("adm.checkNote")}</p>
        {pending.length === 0 ? (
          <p className="card p-4">{t("adm.none")}</p>
        ) : (
          <ul className="space-y-3">
            {pending.map(({ p, name, email }) => (
              <li key={p.userId} className="card space-y-2 p-4">
                <h3 className="font-bold">
                  {name} · {email}
                </h3>
                <p className="text-sm">
                  {t("sch.subjects")}: {p.subjects.join(", ") || "—"} · {t("sch.formats")}: {p.formats.join(", ") || "—"}
                </p>
                <p className="text-sm whitespace-pre-wrap">
                  {t("sch.experience")}: {p.experience || "—"}
                </p>
                <ReviewApplicationForm userId={p.userId} />
              </li>
            ))}
          </ul>
        )}
      </section>
      <section aria-labelledby="audit-h" className="card p-4">
        <h2 id="audit-h" className="text-lg font-bold">
          {t("adm.audit")}
        </h2>
        <ul className="mt-2 space-y-1 text-sm">
          {log.map(({ l, actor }) => (
            <li key={l.id}>
              <time dateTime={l.createdAt.toISOString()}>{formatDateTime(locale, l.createdAt, "Asia/Almaty")}</time> · {actor ?? "—"} · <code>{l.action}</code> · {l.targetType}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
