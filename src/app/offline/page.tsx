import Link from "next/link";
import { WifiOff } from "lucide-react";
import { Logo } from "@/components/ui/Logo";
import { getT } from "@/lib/i18n/server";

/** Fallback shown by the service worker for pages that need the network. Contains no personal data. */
export default async function OfflinePage() {
  const { t } = await getT();
  return (
    <div className="mx-auto max-w-lg p-4">
      <Logo />
      <main id="main" tabIndex={-1} className="card mt-6 space-y-3 p-5">
        <h1 className="flex items-center gap-2 text-2xl font-extrabold">
          <WifiOff aria-hidden="true" /> {t("off.pageTitle")}
        </h1>
        <p>{t("off.pageText")}</p>
        <p className="text-sm text-muted">{t("off.limits")}</p>
        <Link href="/offline-library" className="btn btn-primary">
          {t("off.open")}
        </Link>
      </main>
    </div>
  );
}
