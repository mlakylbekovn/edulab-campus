import { GraduationCap, ShieldCheck } from "lucide-react";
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
      <header className="app-header">
        <div className="mx-auto flex max-w-[84rem] flex-wrap items-center justify-between gap-2 px-4 py-2">
          <Link href="/home" className="flex min-h-11 items-center rounded-lg">
            <Logo compact />
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            {canAuthor(user) && (
              <Link href="/teacher" className="btn btn-sm btn-ghost max-sm:px-2">
                <GraduationCap aria-hidden="true" size={18} />
                <span className="max-sm:sr-only">{t("profile.role.teacher")}</span>
              </Link>
            )}
            {hasRole(user, "admin") && (
              <Link href="/admin" className="btn btn-sm btn-ghost max-sm:px-2">
                <ShieldCheck aria-hidden="true" size={18} />
                <span className="max-sm:sr-only">{t("nav.admin")}</span>
              </Link>
            )}
            <LanguageSwitcher />
            <DisplaySettingsButton />
            <SignOutButton compact />
          </div>
        </div>
      </header>
      <div className="app-body">
        <BottomNav />
        <main id="main" tabIndex={-1} className="app-main">
          {children}
        </main>
      </div>
      <OfflineGuard userId={user.id} />
    </div>
  );
}
