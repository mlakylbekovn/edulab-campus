import type { Metadata } from "next";
import Link from "next/link";
import { and, eq } from "drizzle-orm";
import { SignOutButton } from "@/components/layout/SignOutButton";
import { ApplyTeacherButton } from "@/features/accessibility/ApplyTeacherButton";
import { JoinClassForm } from "@/features/accessibility/JoinClassForm";
import { ProfileForm } from "@/features/accessibility/ProfileForm";
import { ClearDownloadsButton } from "@/features/offline/ClearDownloadsButton";
import { getPointTotals } from "@/features/learning/server/points";
import { requireUser } from "@/lib/auth/session";
import { db, schema } from "@/lib/db";
import { roleKey } from "@/lib/i18n/keys";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t("profile.title") };
}

export default async function ProfilePage() {
  const user = await requireUser();
  const { t } = await getT();
  const [[lp], [ap], points, groups] = await Promise.all([
    db.select().from(schema.learnerProfiles).where(eq(schema.learnerProfiles.userId, user.id)).limit(1),
    db.select().from(schema.accessibilityPreferences).where(eq(schema.accessibilityPreferences.userId, user.id)).limit(1),
    getPointTotals(user.id),
    db
      .select({ id: schema.classes.id, name: schema.classes.name, teacher: schema.user.name })
      .from(schema.classMemberships)
      .innerJoin(schema.classes, eq(schema.classes.id, schema.classMemberships.classId))
      .innerJoin(schema.user, eq(schema.user.id, schema.classes.teacherId))
      .where(and(eq(schema.classMemberships.userId, user.id), eq(schema.classMemberships.status, "active"))),
  ]);
  const initials = user.name
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase())
    .join("");

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center gap-4">
        <span aria-hidden="true" className="flex h-16 w-16 items-center justify-center rounded-full bg-[var(--gradient)] text-2xl font-extrabold text-on-primary" style={{ background: "var(--gradient)" }}>
          {initials}
        </span>
        <div>
          <h1 className="text-3xl font-extrabold">{user.name}</h1>
          <p className="text-muted">{user.email}</p>
          <p className="text-sm">
            {t("profile.roles")}: {user.roles.map((r) => t(roleKey(r))).join(", ")} · {t("common.points", { n: points.total })}
          </p>
          {user.teacherStatus === "pending" && <p className="text-sm text-warning">{t("profile.teacherPending")}</p>}
          {user.teacherStatus === "rejected" && <p className="text-sm text-danger">{t("profile.teacherRejected")}</p>}
        </div>
      </header>

      <ProfileForm
        learnerType={lp?.learnerType ?? "school"}
        grade={lp?.grade ?? null}
        level={lp?.level ?? "standard"}
        timeZone={lp?.timeZone ?? "Asia/Almaty"}
        prefs={(ap?.prefs ?? {}) as Record<string, unknown>}
        share={ap?.shareWithTeachers ?? []}
      />

      <section aria-labelledby="groups" className="card space-y-3 p-4">
        <h2 id="groups" className="text-lg font-bold">
          {t("profile.groups")}
        </h2>
        {groups.length === 0 ? (
          <p className="text-muted">{t("profile.noGroups")}</p>
        ) : (
          <ul className="space-y-2">
            {groups.map((g) => (
              <li key={g.id} className="flex flex-wrap items-center justify-between gap-2">
                <span>
                  <span className="font-semibold">{g.name}</span> · {t("catalog.teacher", { name: g.teacher })}
                </span>
                <Link href={`/classes/${g.id}`} className="btn btn-sm btn-secondary">
                  {t("profile.openRoom")}
                </Link>
              </li>
            ))}
          </ul>
        )}
        <h3 className="font-bold">{t("profile.joinTitle")}</h3>
        <JoinClassForm />
      </section>

      <section aria-labelledby="device" className="card space-y-3 p-4">
        <h2 id="device" className="text-lg font-bold">
          {t("profile.dangerZone")}
        </h2>
        <ClearDownloadsButton />
        {!user.teacherStatus && !user.roles.includes("teacher") && <ApplyTeacherButton />}
        <SignOutButton />
      </section>
    </div>
  );
}
