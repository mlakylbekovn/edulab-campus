import { describe, expect, it } from "vitest";
import { formatDuration } from "@/lib/i18n/format";
import { interpolate } from "@/lib/i18n/translate";

describe("i18n", () => {
  it("formats durations per locale", () => {
    expect(formatDuration("kk", 80)).toBe("1 сағ 20 мин");
    expect(formatDuration("en", 80)).toBe("1 h 20 min");
    expect(formatDuration("ru", 80)).toBe("1 ч 20 мин");
  });
  it("interpolates params", () => expect(interpolate("Hi {name}", { name: "Әлия" })).toBe("Hi Әлия"));
});
