"use client";
import { useActionState } from "react";
import { joinClassAction } from "@/app/actions/profile";
import { useT } from "@/lib/i18n/client";

export function JoinClassForm() {
  const { t } = useT();
  const [state, action, pending] = useActionState(joinClassAction, { status: "idle" } as { status: string; name?: string });
  return (
    <form action={action} className="flex flex-wrap items-end gap-2">
      <div>
        <label htmlFor="join-code" className="block font-semibold">
          {t("profile.joinCode")}
        </label>
        <input id="join-code" name="code" autoComplete="off" autoCapitalize="characters" className="field w-48" aria-describedby="join-status" />
      </div>
      <button type="submit" className="btn btn-secondary" disabled={pending}>
        {t("profile.join")}
      </button>
      <p id="join-status" role="status" className={`w-full font-semibold ${state.status === "error" ? "text-danger" : "text-success"}`}>
        {state.status === "joined" ? t("profile.joined", { name: state.name ?? "" }) : state.status === "error" ? t("profile.joinError") : ""}
      </p>
    </form>
  );
}
