import { getT } from "@/lib/i18n/server";

export default async function Loading() {
  const { t } = await getT();
  return (
    <p role="status" className="p-6 text-muted">
      {t("common.loading")}
    </p>
  );
}
