import Link from "next/link";
import { getT } from "@/lib/i18n/server";

export default async function Forbidden() {
  const { t } = await getT();
  return (
    <main id="main" className="mx-auto max-w-md p-6 text-center">
      <h1 className="text-2xl font-bold">{t("common.forbidden")}</h1>
      <Link href="/home" className="btn btn-primary mt-4">
        {t("common.toHome")}
      </Link>
    </main>
  );
}
