import type { Metadata } from "next";
import Link from "next/link";
import { desc, eq, sql } from "drizzle-orm";
import { CreateClassForm } from "@/features/classes/CreateClassForm";
import { requireUser } from "@/lib/auth/session";
import { db, schema } from "@/lib/db";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t("cl.title") };
}

export default async function TeacherClasses() {
  const user = await requireUser();
  const { t } = await getT();
  const approved = user.roles.includes("teacher") || user.roles.includes("admin");
  const classes = await db
    .select({
      id: schema.classes.id,
      name: schema.classes.name,
      joinCode: schema.classes.joinCode,
      members: sql<number>`(select count(*)::int from ${schema.classMemberships} m where m.class_id = "classes"."id" and m.status = 'active')`,
      toReview: sql<number>`(select count(*)::int from ${schema.submissions} s join ${schema.assignments} a on a.id = s.assignment_id where a.class_id = "classes"."id" and s.status = 'submitted')`,
    })
    .from(schema.classes)
    .where(eq(schema.classes.teacherId, user.id))
    .orderBy(desc(schema.classes.createdAt));
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-extrabold">{t("cl.title")}</h1>
      {!approved && <p className="rounded-xl border-2 border-warning p-3">{t("cl.needApproval")}</p>}
      {classes.length === 0 ? (
        <p className="card p-4">{t("cl.none")}</p>
      ) : (
        <ul className="space-y-2">
          {classes.map((c) => (
            <li key={c.id} className="card flex flex-wrap items-center justify-between gap-2 p-3">
              <div>
                <p className="font-bold">{c.name}</p>
                <p className="text-sm text-muted">
                  {t("cl.membersCount", { n: c.members })} · {t("cl.code", { code: c.joinCode })} · {t("teacher.toReview")}: {c.toReview}
                </p>
              </div>
              <Link href={`/teacher/classes/${c.id}`} className="btn btn-sm btn-secondary">
                {t("common.open")}
                <span className="sr-only">: {c.name}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {approved && (
        <section aria-labelledby="new-class-h" id="new-class" className="card p-4">
          <h2 id="new-class-h" className="mb-3 text-lg font-bold">
            {t("teacher.newClass")}
          </h2>
          <CreateClassForm />
        </section>
      )}
    </div>
  );
}
