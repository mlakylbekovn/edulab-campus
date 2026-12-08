"use client";
import { useTransition } from "react";
import { markNotificationsReadAction } from "@/app/actions/classes";
import { useT } from "@/lib/i18n/client";
import type { TKey } from "@/lib/i18n/translate";

export function NotificationsList({ items }: { items: { id: string; kind: string; payload: Record<string, string>; readAt: string | null }[] }) {
  const { t } = useT();
  const [pending, start] = useTransition();
  const unread = items.filter((i) => !i.readAt);
  return (
    <section aria-labelledby="notif" className="card p-4">
      <h2 id="notif" className="text-lg font-bold">
        {t("teacher.notifications")} {unread.length > 0 && <span className="text-accent">({unread.length})</span>}
      </h2>
      {unread.length === 0 ? (
        <p className="text-muted">{t("teacher.noNotifications")}</p>
      ) : (
        <>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {unread.slice(0, 10).map((n) => (
              <li key={n.id}>{t(`notif.${n.kind}` as TKey, n.payload)}</li>
            ))}
          </ul>
          <button type="button" className="btn btn-sm btn-ghost mt-2" disabled={pending} onClick={() => start(async () => void (await markNotificationsReadAction()))}>
            {t("notif.markRead")}
          </button>
        </>
      )}
    </section>
  );
}
