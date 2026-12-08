import { describe, expect, it } from "vitest";
import { extractJson, generatedQuizSchema, groundedInLesson } from "@/lib/validation/quiz";

const q = (prompt: string, correctIndex = 0, options = ["proton", "neutron", "electron", "nucleus"]) => ({ prompt, options, correctIndex, explanation: "Explained here." });
const good = { questions: [1, 2, 3, 4, 5].map((i) => q(`What is a proton? (${i})`, i % 4)) };

describe("quiz validation", () => {
  it("accepts a well-formed 5x4 quiz", () => expect(generatedQuizSchema.safeParse(good).success).toBe(true));
  it("rejects 4 questions", () => expect(generatedQuizSchema.safeParse({ questions: good.questions.slice(0, 4) }).success).toBe(false));
  it("rejects an out-of-range answer index", () => {
    const bad = structuredClone(good);
    bad.questions[0].correctIndex = 4;
    expect(generatedQuizSchema.safeParse(bad).success).toBe(false);
  });
  it("rejects duplicate questions and duplicate options", () => {
    const dupQ = structuredClone(good);
    dupQ.questions[1].prompt = dupQ.questions[0].prompt;
    expect(generatedQuizSchema.safeParse(dupQ).success).toBe(false);
    const dupO = structuredClone(good);
    dupO.questions[0].options = ["a", "a", "b", "c"];
    expect(generatedQuizSchema.safeParse(dupO).success).toBe(false);
  });
  it("extracts JSON from fenced output", () => expect(extractJson('```json\n{"a":1}\n```')).toEqual({ a: 1 }));
  it("checks grounding in the lesson text", () => {
    const parsed = generatedQuizSchema.parse(good);
    expect(groundedInLesson(parsed, "A proton is in the nucleus.")).toBe(true);
    expect(groundedInLesson(parsed, "Completely unrelated text about poetry.")).toBe(false);
  });
});
