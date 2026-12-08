"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { setSessionStatusAction } from "@/app/actions/classes";
import { useT } from "@/lib/i18n/client";
import type { TKey } from "@/lib/i18n/translate";
import { useOnline } from "@/features/offline/OfflineBanner";

type Msg = { id: string; text: string; kind: "message" | "question" | "format_request"; createdAt: string; authorName: string; isTeacher: boolean; mine: boolean };

/**
 * Text class room. Polls every 5 s. New messages never take focus: they are held behind a
 * "N new messages — Show" control unless the user is at the end of the list; announcements are opt-in.
 */
export function ClassRoom({ classId, isTeacher, initialStatus }: { classId: string; isTeacher: boolean; initialStatus: string }) {
  const { t } = useT();
  const online = useOnline();
  const [messages, setMessages] = useState<Msg[]>([]);
  const [pendingNew, setPendingNew] = useState<Msg[]>([]);
  const [status, setStatus] = useState(initialStatus);
  const [text, setText] = useState("");
  const [asQuestion, setAsQuestion] = useState(false);
  const [announce, setAnnounce] = useState(false);
  const [liveText, setLiveText] = useState("");
  const [err, setErr] = useState<TKey | null>(null);
  const lastRef = useRef<string | null>(null);
  const loaded = useRef(false);

  const poll = useCallback(async () => {
    const url = `/api/classes/${classId}/messages${lastRef.current ? `?after=${encodeURIComponent(lastRef.current)}` : ""}`;
    const r = await fetch(url, { cache: "no-store" }).catch(() => null);
    if (!r?.ok) return;
    const d: { status: string; messages: Msg[] } = await r.json();
    setStatus(d.status);
    if (!d.messages.length) return;
    lastRef.current = d.messages[d.messages.length - 1].createdAt;
    if (!loaded.current) {
      loaded.current = true;
      setMessages(d.messages);
      return;
    }
    const others = d.messages.filter((m) => !m.mine);
    const mine = d.messages.filter((m) => m.mine);
    if (mine.length) setMessages((prev) => [...prev, ...mine.filter((m) => !prev.some((p) => p.id === m.id))]);
    if (others.length) {
      setPendingNew((prev) => [...prev, ...others]);
      if (announce) setLiveText(others.map((m) => `${m.authorName}: ${m.text}`).join(". "));
    }
  }, [classId, announce]);

  useEffect(() => {
    const first = setTimeout(poll, 0);
    const h = setInterval(() => {
      if (document.visibilityState === "visible" && navigator.onLine) poll();
    }, 5000);
    return () => {
      clearTimeout(first);
      clearInterval(h);
    };
  }, [poll]);

  async function send(kind: Msg["kind"], body: string) {
    if (!body.trim()) return;
    if (!navigator.onLine) return setErr("room.notSent");
    setErr(null);
    const r = await fetch(`/api/classes/${classId}/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: body, kind }),
    }).catch(() => null);
    if (!r?.ok) return setErr("room.notSent");
    setText("");
    setAsQuestion(false);
    poll();
  }

  const label = (m: Msg) => (m.kind === "question" ? t("room.question") : m.kind === "format_request" ? t("room.format") : null);

  return (
    <div className="space-y-4">
      <p className="font-semibold" role="status">
        {t(`room.status.${status}` as TKey)}
      </p>
      {isTeacher && (
        <div className="flex flex-wrap gap-2">
          {status !== "live" && (
            <button type="button" className="btn btn-primary btn-sm" onClick={async () => (await setSessionStatusAction(classId, "live")).ok && setStatus("live")}>
              {t("room.start")}
            </button>
          )}
          {status === "live" && (
            <button type="button" className="btn btn-secondary btn-sm" onClick={async () => (await setSessionStatusAction(classId, "ended")).ok && setStatus("ended")}>
              {t("room.end")}
            </button>
          )}
        </div>
      )}

      <section aria-labelledby="msgs-h" className="card p-4">
        <h2 id="msgs-h" className="mb-2 font-bold">
          {t("room.messages")}
        </h2>
        {messages.length === 0 && pendingNew.length === 0 ? (
          <p className="text-muted">{t("room.empty")}</p>
        ) : (
          <ol className="space-y-2">
            {messages.map((m) => (
              <li key={m.id} className={`rounded-xl border p-2 ${m.isTeacher ? "border-accent" : "border-border"}`}>
                <p className="text-xs font-bold text-muted">
                  {m.authorName}
                  {m.isTeacher ? ` (${t("room.teacher")})` : ""}
                  {label(m) ? ` · ${label(m)}` : ""} · <time dateTime={m.createdAt}>{new Date(m.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</time>
                </p>
                <p className="whitespace-pre-wrap break-words">{m.text}</p>
              </li>
            ))}
          </ol>
        )}
        {pendingNew.length > 0 && (
          <button
            type="button"
            className="btn btn-sm btn-secondary mt-3"
            onClick={() => {
              setMessages((prev) => [...prev, ...pendingNew.filter((n) => !prev.some((p) => p.id === n.id))]);
              setPendingNew([]);
            }}
          >
            {t("room.newMessages", { n: pendingNew.length })} — {t("room.showNew")}
          </button>
        )}
        <div aria-live="polite" className="sr-only">
          {announce ? liveText : ""}
        </div>
      </section>

      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input type="checkbox" checked={announce} onChange={(e) => setAnnounce(e.target.checked)} className="h-5 w-5 accent-[var(--accent)]" />
        {t("room.announce")}
      </label>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(asQuestion ? "question" : "message", text);
        }}
        className="space-y-2"
      >
        <label htmlFor="room-input" className="block font-semibold">
          {t("room.input")}
        </label>
        <textarea id="room-input" rows={3} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} className="field" />
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" className="btn btn-primary" disabled={!online || !text.trim()}>
            {t("room.send")}
          </button>
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <input type="checkbox" checked={asQuestion} onChange={(e) => setAsQuestion(e.target.checked)} className="h-5 w-5 accent-[var(--accent)]" />
            {t("room.asQuestion")}
          </label>
          {!isTeacher && (
            <button type="button" className="btn btn-ghost btn-sm" disabled={!online} onClick={() => send("format_request", t("room.formatRequestText"))}>
              {t("room.formatRequest")}
            </button>
          )}
        </div>
        <div role="alert">{err && <p className="font-semibold text-danger">⚠ {t(err)}</p>}</div>
      </form>
    </div>
  );
}
