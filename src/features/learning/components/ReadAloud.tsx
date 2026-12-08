"use client";
import { Pause, Play, Square, Volume2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { localeLabels, type Locale } from "@/lib/i18n/config";
import { useT } from "@/lib/i18n/client";

/**
 * Read-aloud via the Web Speech API, only if the device has a voice for the language.
 * A good Kazakh voice is not assumed. The text always stays available.
 */
export function ReadAloud({ text, lang }: { text: string; lang: Locale }) {
  const { t } = useT();
  const [voice, setVoice] = useState<SpeechSynthesisVoice | null | undefined>(undefined);
  const [state, setState] = useState<"idle" | "speaking" | "paused">("idle");
  const [rate, setRate] = useState(1);
  const uttRef = useRef<SpeechSynthesisUtterance | null>(null);

  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      const id = setTimeout(() => setVoice(null), 0);
      return () => clearTimeout(id);
    }
    const pick = () => {
      const prefix = lang.toLowerCase();
      const v = speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith(prefix));
      setVoice(v ?? null);
    };
    const first = setTimeout(pick, 0);
    speechSynthesis.addEventListener("voiceschanged", pick);
    const stop = () => speechSynthesis.cancel();
    window.addEventListener("edulab:signout", stop);
    return () => {
      clearTimeout(first);
      speechSynthesis.removeEventListener("voiceschanged", pick);
      window.removeEventListener("edulab:signout", stop);
      speechSynthesis.cancel();
    };
  }, [lang]);

  if (voice === undefined) return null;
  if (voice === null)
    return (
      <p className="flex items-center gap-2 text-sm text-muted">
        <Volume2 aria-hidden="true" size={16} />
        {t("lesson.noVoice")}
      </p>
    );

  function play() {
    if (state === "paused") {
      speechSynthesis.resume();
      setState("speaking");
      return;
    }
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.voice = voice!;
    u.lang = localeLabels[lang].bcp47;
    u.rate = rate;
    u.onend = () => setState("idle");
    u.onerror = () => setState("idle");
    uttRef.current = u;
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
        <button type="button" className="btn btn-sm btn-secondary" onClick={play}>
          <Play aria-hidden="true" size={16} /> {state === "paused" ? t("lesson.resume") : t("lesson.listen")}
        </button>
      )}
      {state !== "idle" && (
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
      <span className="w-full text-xs text-muted">{t("lesson.voiceNote")}</span>
    </div>
  );
}
