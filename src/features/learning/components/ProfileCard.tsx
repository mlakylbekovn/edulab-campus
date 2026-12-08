"use client";
import Link from "next/link";
import { useState, useTransition } from "react";
import { dismissProfileCardAction } from "@/app/actions/learning";
import { useT } from "@/lib/i18n/client";

export function ProfileCard() {
  const { t } = useT();
  const [hidden, setHidden] = useState(false);
  const [, start] = useTransition();
  if (hidden) return null;
  return (
    <section aria-labelledby="profile-card" className="card border-accent p-4">
      <h2 id="profile-card" className="text-lg font-bold">
        {t("home.profileCard.title")}
      </h2>
      <p className="mt-1 text-muted">{t("home.profileCard.text")}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Link href="/profile#learning" className="btn btn-primary btn-sm">
          {t("home.profileCard.action")}
        </Link>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => {
            setHidden(true);
            start(async () => {
              await dismissProfileCardAction();
            });
          }}
        >
          {t("home.profileCard.dismiss")}
        </button>
      </div>
    </section>
  );
}
