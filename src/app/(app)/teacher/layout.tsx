import { redirect } from "next/navigation";
import { canAuthor, requireUser } from "@/lib/auth/session";

export default async function TeacherLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  if (!canAuthor(user)) redirect("/forbidden");
  return <>{children}</>;
}
