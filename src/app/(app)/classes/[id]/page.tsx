import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { ClassRoom } from "@/features/classes/ClassRoom";
import { requireUser } from "@/lib/auth/session";
import { db, schema } from "@/lib/db";
import { getT } from "@/lib/i18n/server";
import { isClassMember } from "@/lib/permissions";

export default async function ClassRoomPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { t } = await getT();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const [cls] = await db.select().from(schema.classes).where(eq(schema.classes.id, id)).limit(1);
  if (!cls) notFound();
  const isTeacher = cls.teacherId === user.id || user.roles.includes("admin");
  if (!isTeacher && !(await isClassMember(user.id, id))) notFound();
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-extrabold">{t("room.title", { name: cls.name })}</h1>
      <ClassRoom classId={id} isTeacher={isTeacher} initialStatus={cls.sessionStatus} />
    </div>
  );
}
