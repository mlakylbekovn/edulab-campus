import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthForm } from "@/features/auth/AuthForm";
import { getCurrentUser } from "@/lib/auth/session";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t("auth.signInTitle") };
}

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  if (await getCurrentUser()) redirect("/home");
  const { t } = await getT();
  const { next } = await searchParams;
  return (
    <div className="card p-5 sm:p-7">
      <h1 className="mb-4 text-2xl font-extrabold">{t("auth.signInTitle")}</h1>
      <AuthForm mode="sign-in" next={typeof next === "string" ? next : undefined} />
    </div>
  );
}
