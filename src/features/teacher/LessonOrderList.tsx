"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { moveLessonAction } from "@/app/actions/teacher";
import { useT } from "@/lib/i18n/client";
import type { TKey } from "@/lib/i18n/translate";

type Item = { id: string; title: string; status: string; position: number };

/** Reordering with buttons (no drag-and-drop required). Focus stays on the moved item's button. */
export function LessonOrderList({ items }: { items: Item[] }) {
  const { t } = useT();
  const router = useRouter();
  const [list, setList] = useState(items);
  const [msg, setMsg] = useState("");
  const [, start] = useTransition();
  const btns = useRef(new Map<string, HTMLButtonElement | null>());

  function move(i: number, dir: "up" | "down") {
    const j = dir === "up" ? i - 1 : i + 1;
    if (j < 0 || j >= list.length) return;
    const next = [...list];
    [next[i], next[j]] = [next[j], next[i]];
    setList(next);
    const moved = next[j];
    setMsg(t("tc.moved", { title: moved.title, n: j + 1 }));
    requestAnimationFrame(() => {
      const target = btns.current.get(`${moved.id}-${dir}`) ?? btns.current.get(`${moved.id}-${dir === "up" ? "down" : "up"}`);
      target?.focus();
    });
    start(async () => {
      const r = await moveLessonAction(moved.id, dir);
      if (!r.ok) {
        setList(list);
        setMsg(t("common.notSaved"));
      }
      router.refresh();
    });
  }

  return (
    <>
      <ol className="space-y-2">
        {list.map((l, i) => (
          <li key={l.id} className="card flex flex-wrap items-center gap-2 p-3">
            <span className="min-w-0 flex-1">
              <span className="font-semibold">
                {i + 1}. {l.title}
              </span>
              <span className="block text-sm text-muted">{t(`tc.status.${l.status}` as TKey)}</span>
            </span>
            <button
              type="button"
              ref={(el) => void btns.current.set(`${l.id}-up`, el)}
              className="btn btn-sm btn-ghost"
              onClick={() => move(i, "up")}
              disabled={i === 0}
            >
              <ArrowUp aria-hidden="true" size={16} />
              <span className="sr-only">
                {t("tc.moveUp")}: {l.title}
              </span>
            </button>
            <button
              type="button"
              ref={(el) => void btns.current.set(`${l.id}-down`, el)}
              className="btn btn-sm btn-ghost"
              onClick={() => move(i, "down")}
              disabled={i === list.length - 1}
            >
              <ArrowDown aria-hidden="true" size={16} />
              <span className="sr-only">
                {t("tc.moveDown")}: {l.title}
              </span>
            </button>
            <Link href={`/teacher/lessons/${l.id}`} className="btn btn-sm btn-secondary">
              {t("tc.edit")}
              <span className="sr-only">: {l.title}</span>
            </Link>
          </li>
        ))}
      </ol>
      <p role="status" className="sr-only">
        {msg}
      </p>
    </>
  );
}
