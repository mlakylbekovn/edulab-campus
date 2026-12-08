"use client";
import { useActionState } from "react";
import { createClassAction } from "@/app/actions/classes";
import { FormStatus } from "@/components/forms/FormStatus";
import { useT } from "@/lib/i18n/client";

export function CreateClassForm() {
  const { t } = useT();
  const [state, action, pending] = useActionState(createClassAction, null);
  return (
    <form action={action} className="flex flex-wrap items-end gap-2">
      <div className="min-w-0 flex-1">
        <label htmlFor="class-name" className="block font-semibold">
          {t("cl.name")}
        </label>
        <input id="class-name" name="name" required maxLength={100} className="field" />
      </div>
      <button type="submit" className="btn btn-primary" disabled={pending}>
        {t("cl.create")}
      </button>
      <div className="w-full">
        <FormStatus state={state} okText="common.saved" />
      </div>
    </form>
  );
}
