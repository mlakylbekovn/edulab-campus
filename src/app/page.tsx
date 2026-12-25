import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Bot, FlaskConical, Layers, PenLine } from "lucide-react";
import { Logo } from "@/components/ui/Logo";
import { SubjectCover } from "@/components/ui/SubjectCover";
import { DisplaySettingsButton } from "@/features/accessibility/DisplaySettingsButton";
import { LanguageSwitcher } from "@/features/accessibility/LanguageSwitcher";
import { getCurrentUser } from "@/lib/auth/session";
import { subjectKey } from "@/lib/i18n/keys";
import { getT } from "@/lib/i18n/server";

const SUBJECTS = ["chemistry", "physics", "math", "languages"] as const;

export default async function Landing() {
  if (await getCurrentUser()) redirect("/home");
  const { t } = await getT();
  const features = [
    { icon: Layers, title: t("landing.f1.title"), text: t("landing.f1.text") },
    { icon: Bot, title: t("landing.f2.title"), text: t("landing.f2.text") },
    { icon: PenLine, title: t("landing.f3.title"), text: t("landing.f3.text") },
  ];
  return (
    <div className="min-h-dvh">
      <header className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-3">
        <Logo compact />
        <div className="flex flex-wrap items-center gap-2">
          <LanguageSwitcher />
          <DisplaySettingsButton />
        </div>
      </header>
      <main id="main" tabIndex={-1} className="mx-auto max-w-6xl space-y-14 px-4 pb-16 pt-2">
        <section aria-labelledby="hero" className="hero grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
          <div className="p-6 sm:p-10 lg:self-center">
            <h1 id="hero" className="text-4xl font-extrabold leading-[1.08] sm:text-5xl">
              {t("landing.title")}
            </h1>
            <p className="mt-4 text-lg">{t("landing.text")}</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/sign-up" className="btn btn-primary btn-lg">
                {t("landing.start")}
              </Link>
              <Link href="/sign-in" className="btn btn-secondary btn-lg">
                {t("landing.signIn")}
              </Link>
            </div>
          </div>
          <Image src="/images/campus.webp" alt="" width={1280} height={765} priority className="photo cover max-lg:aspect-[16/9] lg:min-h-[27rem]" />
        </section>

        <section aria-labelledby="features">
          <h2 id="features" className="mb-5 text-3xl font-extrabold">
            {t("landing.featuresTitle")}
          </h2>
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
            <div className="card overflow-hidden">
              <Image src="/images/room-lab.webp" alt="" width={800} height={434} className="photo cover !h-auto" />
              <div className="p-6">
                <h3 className="flex items-center gap-2 text-2xl font-bold">
                  <FlaskConical aria-hidden="true" className="shrink-0 text-accent" />
                  {t("landing.f4.title")}
                </h3>
                <p className="mt-2 text-muted">{t("landing.f4.text")}</p>
              </div>
            </div>
            <ul className="grid content-between gap-7 lg:py-4">
              {features.map((f) => (
                <li key={f.title} className="flex gap-4">
                  <span aria-hidden="true" className="medal medal-on">
                    <f.icon size={24} />
                  </span>
                  <div>
                    <h3 className="text-xl font-bold">{f.title}</h3>
                    <p className="mt-1 text-muted">{f.text}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section aria-labelledby="subjects">
          <h2 id="subjects" className="mb-5 text-3xl font-extrabold">
            {t("landing.subjects")}
          </h2>
          <ul className="grid grid-cols-1 gap-4 min-[420px]:grid-cols-2 lg:grid-cols-4">
            {SUBJECTS.map((s) => (
              <li key={s} className="card overflow-hidden">
                <SubjectCover subject={s} />
                <p className="p-4 text-lg font-bold">{t(subjectKey(s))}</p>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="story" className="hero p-6 sm:p-10">
          <h2 id="story" className="text-2xl font-extrabold">
            {t("landing.storyTitle")}
          </h2>
          <p className="prose-read mt-3 text-lg">{t("landing.storyText")}</p>
        </section>
      </main>
    </div>
  );
}
