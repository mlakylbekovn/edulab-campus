"use client";
import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth/client";
import { useT } from "@/lib/i18n/client";
import { clearPersonalCaches } from "@/features/offline/clear";

export function SignOutButton({ compact = false }: { compact?: boolean }) {
  const { t } = useT();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      className="btn btn-sm btn-ghost max-sm:px-2"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        window.dispatchEvent(new Event("edulab:signout"));
        await clearPersonalCaches();
        await authClient.signOut().catch(() => {});
        router.replace("/sign-in");
        router.refresh();
      }}
    >
      <LogOut aria-hidden="true" size={18} />
      <span className={compact ? "max-sm:sr-only" : ""}>{t("common.signOut")}</span>
    </button>
  );
}
