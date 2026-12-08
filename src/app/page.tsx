import Link from "next/link";
import { redirect } from "next/navigation";
import { Bot, FlaskConical, Layers, PenLine } from "lucide-react";
import { Logo } from "@/components/ui/Logo";
import { DisplaySettingsButton } from "@/features/accessibility/DisplaySettingsButton";
import { LanguageSwitcher } from "@/features/accessibility/LanguageSwitcher";
import { getCurrentUser } from "@/lib/auth/session";
import { getT } from "@/lib/i18n/server";

export default async function Landing() {
  if (await getCurrentUser()) redirect("/home");
  const { t } = await getT();
  const features = [
    { icon: Layers, title: t("landing.f1.title"), text: t("landing.f1.text") },
    { icon: Bot, title: t("landing.f2.title"), text: t("landing.f2.text") },
    { icon: PenLine, title: t("landing.f3.title"), text: t("landing.f3.text") },
    { icon: FlaskConical, title: t("landing.f4.title"), text: t("landing.f4.text") },
  ];
  return (
    <div className="min-h-dvh">
      <header className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 px-4 py-3">
        <Logo />
        <div className="flex flex-wrap items-center gap-2">
          <LanguageSwitcher />
          <DisplaySettingsButton />
        </div>
      </header>
      <main id="main" tabIndex={-1} className="mx-auto max-w-5xl px-4 pb-16">
        <section aria-labelledby="hero" className="py-10">
          <h1 id="hero" className="max-w-3xl text-3xl font-extrabold leading-tight sm:text-5xl">
            {t("landing.title")}
          </h1>
          <p className="prose-read mt-4 text-lg text-muted">{t("landing.text")}</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/sign-up" className="btn btn-primary">
              {t("landing.start")}
            </Link>
            <Link href="/sign-in" className="btn btn-secondary">
              {t("landing.signIn")}
            </Link>
          </div>
        </section>
        <section aria-labelledby="features">
          <h2 id="features" className="mb-4 text-2xl font-bold">
            {t("landing.featuresTitle")}
          </h2>
          <ul className="grid gap-4 sm:grid-cols-2">
            {features.map((f) => (
              <li key={f.title} className="card p-5">
                <f.icon aria-hidden="true" className="mb-2 text-accent" size={28} />
                <h3 className="text-lg font-bold">{f.title}</h3>
                <p className="mt-1 text-muted">{f.text}</p>
              </li>
            ))}
          </ul>
        </section>
        <section aria-labelledby="story" className="card mt-8 p-5">
          <h2 id="story" className="text-xl font-bold">
            {t("landing.storyTitle")}
          </h2>
          <p className="prose-read mt-2 text-muted">{t("landing.storyText")}</p>
        </section>
      </main>
    </div>
  );
}
