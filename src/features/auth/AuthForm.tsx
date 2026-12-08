"use client";
import { Eye, EyeOff } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useRef, useState, useSyncExternalStore } from "react";
import { applyTeacherAction } from "@/app/actions/teacher-apply";
import { authClient } from "@/lib/auth/client";
import { useT } from "@/lib/i18n/client";
import type { TKey } from "@/lib/i18n/translate";

type Mode = "sign-in" | "sign-up";
type Errors = Partial<Record<"name" | "email" | "password" | "form", TKey>>;
const RATE_LIMIT_SECONDS = 10;

function safeNext(next: string | null | undefined) {
  return next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : null;
}

const noop = () => () => {};

export function AuthForm({ mode, next }: { mode: Mode; next?: string }) {
  const { t } = useT();
  // Until hydration the form cannot submit at all, so credentials never end up in a URL.
  const hydrated = useSyncExternalStore(noop, () => true, () => false);
  const router = useRouter();
  const id = useId();
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [role, setRole] = useState<"learner" | "teacher">("learner");
  const summaryRef = useRef<HTMLDivElement>(null);
  const isUp = mode === "sign-up";

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const name = String(fd.get("name") ?? "").trim();
    const email = String(fd.get("email") ?? "").trim();
    const password = String(fd.get("password") ?? "");
    const errs: Errors = {};
    if (isUp && !name) errs.name = "auth.errorName";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errs.email = "auth.errorEmail";
    if (password.length < 8) errs.password = "auth.errorPassword";
    setErrors(errs);
    if (Object.keys(errs).length) {
      requestAnimationFrame(() => summaryRef.current?.focus());
      return;
    }
    setBusy(true);
    try {
      if (isUp) {
        const res = await authClient.signUp.email({ name, email, password });
        if (res.error) {
          setErrors({
            form: res.error.status === 429 ? "auth.errorRateLimit" : res.error.status === 422 || /exist/i.test(res.error.message ?? "") ? "auth.errorExists" : "auth.errorGeneric",
          });
          requestAnimationFrame(() => summaryRef.current?.focus());
          return;
        }
        if (role === "teacher") await applyTeacherAction({});
        router.replace(role === "teacher" ? "/teacher" : "/home");
      } else {
        const res = await authClient.signIn.email({ email, password });
        if (res.error) {
          setErrors({ form: res.error.status === 429 ? "auth.errorRateLimit" : res.error.status === 401 ? "auth.errorInvalid" : "auth.errorGeneric" });
          requestAnimationFrame(() => summaryRef.current?.focus());
          return;
        }
        router.replace(safeNext(next) ?? "/home");
      }
      router.refresh();
    } catch {
      setErrors({ form: "auth.errorGeneric" });
      requestAnimationFrame(() => summaryRef.current?.focus());
    } finally {
      setBusy(false);
    }
  }

  const errorList = Object.entries(errors) as [keyof Errors, TKey][];
  const fieldError = (f: "name" | "email" | "password") =>
    errors[f] ? (
      <p id={`${id}-${f}-err`} className="mt-1 text-sm font-semibold text-danger">
        <span aria-hidden="true">⚠ </span>
        {t(errors[f]!)}
      </p>
    ) : null;

  return (
    <form onSubmit={onSubmit} method="post" action="#" noValidate className="space-y-4" aria-busy={busy}>
      <div ref={summaryRef} tabIndex={-1} role={errorList.length ? "alert" : undefined}>
        {errorList.length > 0 && (
          <div className="rounded-xl border-2 border-danger p-3">
            <p className="font-bold">{t("auth.formErrors", { n: errorList.length })}</p>
            <ul className="ml-5 list-disc">
              {errorList.map(([k, v]) => (
                <li key={k}>
                  {k === "form" ? (
                    t(v, { n: RATE_LIMIT_SECONDS })
                  ) : (
                    <a className="link" href={`#${id}-${k}`}>
                      {t(v)}
                    </a>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {isUp && (
        <div>
          <label htmlFor={`${id}-name`} className="mb-1 block font-semibold">
            {t("auth.name")}
          </label>
          <input
            id={`${id}-name`}
            name="name"
            autoComplete="name"
            className="field"
            aria-invalid={!!errors.name}
            aria-describedby={errors.name ? `${id}-name-err` : undefined}
            required
          />
          {fieldError("name")}
        </div>
      )}

      <div>
        <label htmlFor={`${id}-email`} className="mb-1 block font-semibold">
          {t("auth.email")}
        </label>
        <input
          id={`${id}-email`}
          name="email"
          type="email"
          inputMode="email"
          autoComplete={isUp ? "email" : "username"}
          spellCheck={false}
          className="field"
          aria-invalid={!!errors.email}
          aria-describedby={errors.email ? `${id}-email-err` : undefined}
          required
        />
        {fieldError("email")}
      </div>

      <div>
        <label htmlFor={`${id}-password`} className="mb-1 block font-semibold">
          {t("auth.password")}
        </label>
        <div className="flex gap-2">
          <input
            id={`${id}-password`}
            name="password"
            type={showPw ? "text" : "password"}
            autoComplete={isUp ? "new-password" : "current-password"}
            className="field"
            aria-invalid={!!errors.password}
            aria-describedby={`${id}-pw-hint${errors.password ? ` ${id}-password-err` : ""}`}
            required
          />
          <button
            type="button"
            className="btn btn-ghost shrink-0"
            aria-pressed={showPw}
            onClick={() => setShowPw((v) => !v)}
          >
            {showPw ? <EyeOff aria-hidden="true" size={18} /> : <Eye aria-hidden="true" size={18} />}
            <span className="sr-only">{t("auth.showPassword")}</span>
          </button>
        </div>
        <p id={`${id}-pw-hint`} className="mt-1 text-sm text-muted">
          {t("auth.passwordHint")}
        </p>
        {fieldError("password")}
      </div>

      {isUp && (
        <fieldset>
          <legend className="mb-2 font-semibold">{t("auth.roleQuestion")}</legend>
          <div className="space-y-2">
            {(["learner", "teacher"] as const).map((r) => (
              <label key={r} className="flex min-h-11 items-center gap-3">
                <input
                  type="radio"
                  name="role"
                  value={r}
                  checked={role === r}
                  onChange={() => setRole(r)}
                  className="h-5 w-5 accent-[var(--accent)]"
                />
                {t(r === "learner" ? "auth.roleLearner" : "auth.roleTeacher")}
              </label>
            ))}
          </div>
          {role === "teacher" && <p className="mt-2 rounded-xl bg-surface-2 p-3 text-sm">{t("auth.teacherNote")}</p>}
        </fieldset>
      )}

      <button type="submit" className="btn btn-primary w-full" disabled={busy || !hydrated}>
        {busy ? t("auth.working") : t(isUp ? "auth.signUp" : "auth.signIn")}
      </button>

      <p className="text-center">
        {t(isUp ? "auth.haveAccount" : "auth.noAccount")}{" "}
        <Link className="link font-semibold" href={isUp ? "/sign-in" : "/sign-up"}>
          {t(isUp ? "auth.signIn" : "auth.signUp")}
        </Link>
      </p>
    </form>
  );
}
