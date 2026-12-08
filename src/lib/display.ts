import { z } from "zod";

/** Safe, non-sensitive visual preferences. Stored in a cookie so they apply before sign-in. */
export const DISPLAY_COOKIE = "edulab_display";

export const displaySchema = z.object({
  textSize: z.enum(["100", "125", "150", "200"]).default("100"),
  spacing: z.enum(["normal", "relaxed", "loose"]).default("normal"),
  theme: z.enum(["dark", "light", "contrast"]).default("dark"),
  calm: z.boolean().default(false),
  reduceMotion: z.boolean().default(false),
  readingFont: z.boolean().default(false),
});

export type DisplayPrefs = z.infer<typeof displaySchema>;
export const defaultDisplay: DisplayPrefs = displaySchema.parse({});

export function parseDisplay(raw: string | undefined | null): DisplayPrefs {
  if (!raw) return defaultDisplay;
  try {
    const r = displaySchema.safeParse(JSON.parse(decodeURIComponent(raw)));
    return r.success ? r.data : defaultDisplay;
  } catch {
    return defaultDisplay;
  }
}

export function displayAttributes(p: DisplayPrefs) {
  return {
    "data-theme": p.theme,
    "data-text": p.textSize,
    "data-spacing": p.spacing,
    "data-calm": p.calm ? "true" : "false",
    "data-motion": p.reduceMotion || p.calm ? "reduce" : "auto",
    "data-reading-font": p.readingFont ? "true" : "false",
  } as const;
}
