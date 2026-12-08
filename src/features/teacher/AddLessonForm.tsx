"use client";
import { useRouter } from "next/navigation";
import { useActionState, useEffect } from "react";
import { addLessonAction } from "@/app/actions/teacher";
import { FormStatus } from "@/components/forms/FormStatus";
import { useT } from "@/lib/i18n/client";

export function AddLessonForm({ courseId }: { courseId: string }) {
  const { t } = useT();
  const router = useRouter();
  const [state, action, pending] = useActionState(addLessonAction.bind(null, courseId), null);
  useEffect(() => {
    if (state?.ok) router.push(`/teacher/lessons/${state.lessonId}`);
  }, [state, router]);
  return (
    <form action={action} className="flex flex-wrap items-end gap-2">
      <div className="min-w-0 flex-1">
        <label htmlFor="new-lesson" className="block font-semibold">
          {t("tc.newLessonTitle")}
        </label>
        <input id="new-lesson" name="title" required minLength={2} maxLength={200} className="field" />
      </div>
      <button type="submit" className="btn btn-primary" disabled={pending}>
        {t("tc.addLesson")}
      </button>
      <div className="w-full">
        <FormStatus state={state && !state.ok ? state : null} okText="common.saved" />
      </div>
    </form>
  );
}
