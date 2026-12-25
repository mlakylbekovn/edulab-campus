import Image from "next/image";
import Link from "next/link";
import { DisplaySettingsButton } from "@/features/accessibility/DisplaySettingsButton";
import { LanguageSwitcher } from "@/features/accessibility/LanguageSwitcher";
import { Logo } from "@/components/ui/Logo";
import { getT } from "@/lib/i18n/server";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const { t } = await getT();
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-3">
        <Link href="/" className="flex min-h-11 items-center rounded-lg">
          <Logo compact />
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <LanguageSwitcher />
          <DisplaySettingsButton />
        </div>
      </header>
      <div className="mx-auto grid w-full max-w-6xl flex-1 content-start gap-10 px-4 pb-10 pt-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:items-center lg:content-center">
        <div className="hero hidden lg:block">
          <p className="p-8 text-4xl font-extrabold leading-tight">{t("landing.title")}</p>
          <Image src="/images/campus.webp" alt="" width={1280} height={765} priority className="photo cover !h-auto" />
        </div>
        <main id="main" tabIndex={-1} className="mx-auto w-full max-w-md">
          {children}
        </main>
      </div>
    </div>
  );
}
