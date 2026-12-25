"use client";
import { RotateCcw, Send, Square } from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { useT } from "@/lib/i18n/client";
import type { TKey } from "@/lib/i18n/translate";
import { useOnline } from "@/features/offline/OfflineBanner";

type Msg = { key: string; role: "user" | "assistant"; content: string; clientId?: string; status: "done" | "streaming" | "error" | "stopped" };

function newId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function TutorChat({ lessonId, aiAvailable, titled = true }: { lessonId: string | null; aiAvailable: boolean; titled?: boolean }) {
  const { t } = useT();
  const online = useOnline();
  const inputId = useId();
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<TKey | null>(aiAvailable ? null : "tutor.unavailable");
  const [announce, setAnnounce] = useState("");
  const [sendOnEnter, setSendOnEnter] = useState(true);
  const abortRef = useRef<AbortController | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/tutor${lessonId ? `?lessonId=${lessonId}` : ""}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (cancelled || !d) return;
        setMessages(
          (d.messages as { id: string; role: "user" | "assistant"; content: string; clientId: string | null }[]).map((m) => ({
            key: m.id,
            role: m.role,
            content: m.content,
            clientId: m.clientId ?? undefined,
            status: "done",
          })),
        );
      })
      .catch(() => {});
    const stop = () => abortRef.current?.abort();
    window.addEventListener("edulab:signout", stop);
    return () => {
      cancelled = true;
      window.removeEventListener("edulab:signout", stop);
      abortRef.current?.abort();
    };
  }, [lessonId]);

  const send = useCallback(
    async (text: string, clientId: string, retryKey?: string) => {
      if (!text.trim() || busy) return;
      setBusy(true);
      setNotice(null);
      setAnnounce(t("tutor.thinking"));
      const userKey = retryKey ?? `u-${clientId}`;
      const asstKey = `a-${clientId}`;
      setMessages((prev) => {
        const withoutOld = prev.filter((m) => m.key !== asstKey);
        const hasUser = withoutOld.some((m) => m.key === userKey);
        const next = hasUser
          ? withoutOld.map((m) => (m.key === userKey ? { ...m, status: "done" as const } : m))
          : [...withoutOld, { key: userKey, role: "user" as const, content: text, clientId, status: "done" as const }];
        return [...next, { key: asstKey, role: "assistant", content: "", status: "streaming" }];
      });

      const ctrl = new AbortController();
      abortRef.current = ctrl;
      let acc = "";
      try {
        const res = await fetch("/api/tutor", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ lessonId, message: text, clientId }),
          signal: ctrl.signal,
        });
        if (!res.ok || !res.body) {
          const err = (await res.json().catch(() => ({}))).error;
          const key: TKey = err === "unavailable" ? "tutor.unavailable" : err === "limit" ? "tutor.limit" : "tutor.error";
          setNotice(key);
          setAnnounce(t(key));
          setMessages((prev) => prev.filter((m) => m.key !== asstKey).map((m) => (m.key === userKey ? { ...m, status: "error" } : m)));
          return;
        }
        const reader = res.body.getReader();
        const dec = new TextDecoder();
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          acc += dec.decode(value, { stream: true });
          const snapshot = acc;
          setMessages((prev) => prev.map((m) => (m.key === asstKey ? { ...m, content: snapshot } : m)));
        }
        if (!acc.trim()) throw new Error("empty");
        setMessages((prev) => prev.map((m) => (m.key === asstKey ? { ...m, status: "done" } : m)));
        // One announcement for the finished answer, not one per token.
        setAnnounce(`${t("tutor.done")} ${acc}`);
      } catch (e) {
        if ((e as Error).name === "AbortError") {
          setMessages((prev) => prev.map((m) => (m.key === asstKey ? { ...m, status: "stopped" } : m)));
          setAnnounce(t("tutor.stopped"));
        } else {
          setNotice("tutor.error");
          setAnnounce(t("tutor.error"));
          setMessages((prev) => prev.filter((m) => m.key !== asstKey || acc).map((m) => (m.key === userKey ? { ...m, status: "error" } : m)));
        }
      } finally {
        setBusy(false);
        abortRef.current = null;
      }
    },
    [busy, lessonId, t],
  );

  function submit() {
    const text = input.trim();
    if (!text) return;
    setInput("");
    send(text, newId());
    inputRef.current?.focus();
  }

  const disabled = !aiAvailable || !online;

  return (
    <section aria-labelledby={`${inputId}-title`} className="space-y-3">
      <h2 id={`${inputId}-title`} className={titled ? "text-xl font-bold" : "sr-only"}>
        {t("tutor.title")}
      </h2>
      <p className="text-muted">{lessonId ? t("tutor.intro") : t("tutor.general")}</p>

      {notice && (
        <p className="rounded-xl border-2 border-warning p-3 font-semibold" role="alert">
          {t(notice)}
        </p>
      )}
      {!online && <p className="rounded-xl border border-border p-3">{t("common.offline")}</p>}

      <ol className="space-y-3" aria-label={t("tutor.title")}>
        {messages.length === 0 && <li className="grid min-h-28 place-items-center rounded-2xl border-2 border-dashed border-line p-4 text-center text-muted">{t("tutor.empty")}</li>}
        {messages.map((m) => (
          <li key={m.key} className={`max-w-[min(44rem,92%)] rounded-2xl p-4 ${m.role === "user" ? "ml-auto w-fit bg-hero" : "card"}`}>
            <p className="text-xs font-bold text-muted">{m.role === "user" ? t("tutor.you") : t("tutor.assistant")}</p>
            <p className="whitespace-pre-wrap break-words">{m.content || (m.status === "streaming" ? t("tutor.thinking") : "")}</p>
            {m.status === "stopped" && <p className="text-sm text-muted">{t("tutor.stopped")}</p>}
            {m.status === "error" && m.role === "user" && (
              <button type="button" className="btn btn-sm btn-secondary mt-2" disabled={busy || disabled} onClick={() => send(m.content, m.clientId ?? newId(), m.key)}>
                <RotateCcw aria-hidden="true" size={16} /> {t("tutor.retry")}
              </button>
            )}
          </li>
        ))}
      </ol>

      <div aria-live="polite" role="status" className="sr-only">
        {announce}
      </div>

      <div>
        <p className="mb-1 text-sm font-semibold">{t("tutor.suggestions")}</p>
        <div className="flex flex-wrap gap-2">
          {(["tutor.s1", "tutor.s2", "tutor.s3"] as const).map((k) => (
            <button key={k} type="button" className="btn btn-sm btn-ghost" disabled={disabled} onClick={() => (setInput(t(k)), inputRef.current?.focus())}>
              {t(k)}
            </button>
          ))}
        </div>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        className="space-y-2"
      >
        <label htmlFor={inputId} className="block font-semibold">
          {t("tutor.input")}
        </label>
        <textarea
          id={inputId}
          ref={inputRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && sendOnEnter && !e.nativeEvent.isComposing && e.keyCode !== 229) {
              e.preventDefault();
              submit();
            }
          }}
          rows={3}
          maxLength={2000}
          className="field"
          aria-describedby={`${inputId}-hint`}
          disabled={disabled}
        />
        <p id={`${inputId}-hint`} className="text-sm text-muted">
          {t("tutor.sendModeHint")} {t("tutor.disclaimer")}
        </p>
        <div className="flex flex-wrap items-center gap-3">
          {busy ? (
            <button type="button" className="btn btn-secondary" onClick={() => abortRef.current?.abort()}>
              <Square aria-hidden="true" size={16} /> {t("tutor.stop")}
            </button>
          ) : (
            <button type="submit" className="btn btn-primary" disabled={disabled || !input.trim()}>
              <Send aria-hidden="true" size={16} /> {t("tutor.send")}
            </button>
          )}
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <input type="checkbox" checked={sendOnEnter} onChange={(e) => setSendOnEnter(e.target.checked)} className="h-5 w-5 accent-[var(--accent)]" />
            {t("tutor.sendMode")}
          </label>
        </div>
      </form>
    </section>
  );
}
