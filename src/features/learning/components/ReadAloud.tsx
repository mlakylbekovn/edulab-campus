"use client";
import { Pause, Play, Square, Volume2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { localeLabels, type Locale } from "@/lib/i18n/config";
import { useT } from "@/lib/i18n/client";

/**
 * Read-aloud via the Web Speech API. The speech engine is touched only after the user presses
 * "Listen": then we look for a voice for the language. A good Kazakh voice is not assumed —
 * without one, a clear message is shown and the text stays fully available.
 */
function findVoice(lang: Locale): Promise<SpeechSynthesisVoice | null> {
  return new Promise((resolve) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window) || !window.speechSynthesis) return resolve(null);
    const pick = () => speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith(lang)) ?? null;
    const now = pick();
    if (now || speechSynthesis.getVoices().length) return resolve(now);
    const timer = setTimeout(() => resolve(pick()), 1500);
    speechSynthesis.addEventListener(
      "voiceschanged",
      () => {
        clearTimeout(timer);
        resolve(pick());
      },
      { once: true },
    );
  });
}

export function ReadAloud({ text, lang }: { text: string; lang: Locale }) {
  const { t } = useT();
  const [state, setState] = useState<"idle" | "checking" | "speaking" | "paused" | "novoice">("idle");
  const [rate, setRate] = useState(1);
  const active = useRef(false);

  useEffect(() => {
    const stop = () => {
      if (active.current) speechSynthesis.cancel();
    };
    window.addEventListener("edulab:signout", stop);
    return () => {
      window.removeEventListener("edulab:signout", stop);
      stop();
    };
  }, []);

  async function play() {
    if (state === "paused") {
      speechSynthesis.resume();
      setState("speaking");
      return;
    }
    setState("checking");
    const voice = await findVoice(lang);
    if (!voice) {
      setState("novoice");
      return;
    }
    active.current = true;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.voice = voice;
    u.lang = localeLabels[lang].bcp47;
    u.rate = rate;
    u.onend = () => setState("idle");
    u.onerror = () => setState("idle");
    speechSynthesis.speak(u);
    setState("speaking");
  }

  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t("lesson.listen")}>
      {state === "speaking" ? (
        <button type="button" className="btn btn-sm btn-secondary" onClick={() => (speechSynthesis.pause(), setState("paused"))}>
          <Pause aria-hidden="true" size={16} /> {t("lesson.pause")}
        </button>
      ) : (
        <button type="button" className="btn btn-sm btn-secondary" onClick={play} disabled={state === "checking"}>
          <Play aria-hidden="true" size={16} /> {state === "paused" ? t("lesson.resume") : t("lesson.listen")}
        </button>
      )}
      {(state === "speaking" || state === "paused") && (
        <button type="button" className="btn btn-sm btn-ghost" onClick={() => (speechSynthesis.cancel(), setState("idle"))}>
          <Square aria-hidden="true" size={16} /> {t("lesson.stopListening")}
        </button>
      )}
      <label className="flex items-center gap-2 text-sm">
        {t("lesson.speed")}
        <select className="field w-auto py-1" value={rate} onChange={(e) => setRate(Number(e.target.value))}>
          {[0.75, 1, 1.25, 1.5].map((r) => (
            <option key={r} value={r}>
              {r}×
            </option>
          ))}
        </select>
      </label>
      <p role="status" className="w-full text-xs text-muted">
        {state === "novoice" ? (
          <span className="flex items-center gap-1 text-sm font-semibold text-text">
            <Volume2 aria-hidden="true" size={16} />
            {t("lesson.noVoice")}
          </span>
        ) : (
          t("lesson.voiceNote")
        )}
      </p>
    </div>
  );
}
