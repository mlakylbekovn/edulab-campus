import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import "./globals.css";
import { DISPLAY_COOKIE, displayAttributes, parseDisplay } from "@/lib/display";
import { I18nProvider } from "@/lib/i18n/client";
import { getLocale, getT } from "@/lib/i18n/server";
import { getDictionary } from "@/lib/i18n/translate";
import { OfflineBanner } from "@/features/offline/OfflineBanner";
import { ServiceWorkerRegistrar } from "@/features/offline/ServiceWorkerRegistrar";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return {
    title: { default: t("meta.title"), template: `%s · EduLab Campus` },
    description: t("meta.description"),
    manifest: "/manifest.webmanifest",
    applicationName: "EduLab Campus",
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#090a1c",
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  const display = parseDisplay((await cookies()).get(DISPLAY_COOKIE)?.value);
  const dictionary = getDictionary(locale);
  return (
    <html lang={locale} {...displayAttributes(display)} suppressHydrationWarning>
      <body className="min-h-dvh antialiased">
        <I18nProvider locale={locale} dictionary={dictionary}>
          <a href="#main" className="sr-only-focusable btn btn-primary fixed left-2 top-2 z-[100]">
            {dictionary["common.skip"]}
          </a>
          <OfflineBanner />
          {children}
          <ServiceWorkerRegistrar />
        </I18nProvider>
      </body>
    </html>
  );
}
