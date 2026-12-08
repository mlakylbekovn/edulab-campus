import { z } from "zod";

export const quizQuestionSchema = z.object({
  prompt: z.string().trim().min(5).max(500),
  options: z.array(z.string().trim().min(1).max(200)).length(4),
  correctIndex: z.number().int().min(0).max(3),
  explanation: z.string().trim().min(5).max(800),
  sectionRef: z.number().int().min(1).max(50).optional(),
});

export const generatedQuizSchema = z
  .object({ questions: z.array(quizQuestionSchema).length(5) })
  .superRefine((q, ctx) => {
    const prompts = new Set<string>();
    q.questions.forEach((qq, i) => {
      const norm = qq.prompt.toLocaleLowerCase().replace(/\s+/g, " ");
      if (prompts.has(norm)) ctx.addIssue({ code: "custom", message: `duplicate question ${i}`, path: ["questions", i] });
      prompts.add(norm);
      const opts = new Set(qq.options.map((o) => o.toLocaleLowerCase().trim()));
      if (opts.size !== 4) ctx.addIssue({ code: "custom", message: `duplicate options in ${i}`, path: ["questions", i] });
    });
  });

export type GeneratedQuiz = z.infer<typeof generatedQuizSchema>;

/** Extracts the first JSON object from model output (tolerates code fences or stray text). */
export function extractJson(text: string): unknown {
  const cleaned = text.replace(/```(?:json)?/gi, "");
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(cleaned.slice(start, end + 1));
  } catch {
    return null;
  }
}

/** Light sanity check against the lesson: a question must share at least one meaningful word with the material. */
export function groundedInLesson(quiz: GeneratedQuiz, lessonText: string) {
  const words = new Set(
    lessonText
      .toLocaleLowerCase()
      .split(/[^\p{L}\p{N}]+/u)
      .filter((w) => w.length >= 4),
  );
  return quiz.questions.every((q) => {
    const qWords = (q.prompt + " " + q.options.join(" ")).toLocaleLowerCase().split(/[^\p{L}\p{N}]+/u);
    return qWords.some((w) => w.length >= 4 && words.has(w));
  });
}

export const submitSchema = z.object({
  answers: z.array(z.object({ questionId: z.uuid(), selectedIndex: z.number().int().min(0).max(3) })).min(1).max(10),
  idempotencyKey: z.string().min(8).max(100),
});
