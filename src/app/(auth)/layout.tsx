import Link from "next/link";
import { DisplaySettingsButton } from "@/features/accessibility/DisplaySettingsButton";
import { LanguageSwitcher } from "@/features/accessibility/LanguageSwitcher";
import { Logo } from "@/components/ui/Logo";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
        <Link href="/" className="rounded-lg">
          <Logo />
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <LanguageSwitcher />
          <DisplaySettingsButton />
        </div>
      </header>
      <main id="main" tabIndex={-1} className="mx-auto w-full max-w-md flex-1 px-4 pb-10 pt-4">
        {children}
      </main>
    </div>
  );
}
