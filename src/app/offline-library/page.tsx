import type { Metadata } from "next";
import { Logo } from "@/components/ui/Logo";
import { DisplaySettingsButton } from "@/features/accessibility/DisplaySettingsButton";
import { OfflineLibrary } from "@/features/offline/OfflineLibrary";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t("off.library") };
}

/**
 * Offline reader shell. Rendered without any user data (it is cached by the service worker);
 * all content comes from the packages in this browser's Cache Storage.
 */
export default async function OfflineLibraryPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 pb-10">
      <header className="flex flex-wrap items-center justify-between gap-2 py-3">
        <a href="/home" className="rounded-lg">
          <Logo />
        </a>
        <DisplaySettingsButton />
      </header>
      <main id="main" tabIndex={-1}>
        <OfflineLibrary />
      </main>
    </div>
  );
}
