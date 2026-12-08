import { describe, expect, it } from "vitest";
import { checkLesson, emptyDraft } from "@/features/teacher/checks";

describe("pre-publish lesson checks", () => {
  it("blocks an empty lesson", () => {
    const keys = checkLesson(emptyDraft()).filter((i) => i.level === "blocker").map((i) => i.key);
    expect(keys).toEqual(expect.arrayContaining(["title", "objective", "sections"]));
  });
  it("requires a full description for every diagram", () => {
    const d = { ...emptyDraft(), title: "T", objective: "O", sections: [{ heading: "H", text: "Text" }], steps: ["s"], figures: [{ title: "Atom", description: "a picture" }] };
    expect(checkLesson(d).map((i) => i.key)).toEqual(["figures"]);
  });
  it("only warns when there is no step-by-step version", () => {
    const d = { ...emptyDraft(), title: "T", objective: "O", sections: [{ heading: "H", text: "Text" }] };
    expect(checkLesson(d)).toEqual([{ key: "steps", level: "warning" }]);
  });
});
