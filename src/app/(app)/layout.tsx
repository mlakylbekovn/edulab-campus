import Link from "next/link";
import { BottomNav } from "@/components/layout/BottomNav";
import { SignOutButton } from "@/components/layout/SignOutButton";
import { Logo } from "@/components/ui/Logo";
import { OfflineGuard } from "@/features/offline/OfflineGuard";
import { DisplaySettingsButton } from "@/features/accessibility/DisplaySettingsButton";
import { LanguageSwitcher } from "@/features/accessibility/LanguageSwitcher";
import { canAuthor, hasRole, requireUser } from "@/lib/auth/session";
import { getT } from "@/lib/i18n/server";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const { t } = await getT();
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 px-4 py-2">
          <Link href="/home" className="rounded-lg">
            <Logo />
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            {canAuthor(user) && (
              <Link href="/teacher" className="btn btn-sm btn-secondary">
                {t("profile.role.teacher")}
              </Link>
            )}
            {hasRole(user, "admin") && (
              <Link href="/admin" className="btn btn-sm btn-secondary">
                {t("nav.admin")}
              </Link>
            )}
            <LanguageSwitcher />
            <DisplaySettingsButton />
            <SignOutButton compact />
          </div>
        </div>
      </header>
      <main id="main" tabIndex={-1} className="with-bottom-nav mx-auto w-full max-w-5xl flex-1 px-4 pt-4">
        {children}
      </main>
      <BottomNav />
      <OfflineGuard userId={user.id} />
    </div>
  );
}
