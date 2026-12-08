/** Automatic pre-publish accessibility/content checks. They do not replace a human review of meaning. */
export type LessonDraft = {
  title: string;
  objective: string;
  plan: string[];
  sections: { heading: string; text: string }[];
  steps: string[];
  example: string;
  figures: { title: string; description: string }[];
  glossary: { term: string; definition: string }[];
};

export type CheckIssue = { key: "title" | "objective" | "sections" | "figures" | "steps"; level: "blocker" | "warning" };

export function checkLesson(d: LessonDraft): CheckIssue[] {
  const issues: CheckIssue[] = [];
  if (!d.title.trim()) issues.push({ key: "title", level: "blocker" });
  if (!d.objective.trim()) issues.push({ key: "objective", level: "blocker" });
  if (!d.sections.some((s) => s.heading.trim() && s.text.trim()) || d.sections.some((s) => !!s.text.trim() !== !!s.heading.trim()))
    issues.push({ key: "sections", level: "blocker" });
  if (d.figures.some((f) => f.description.trim().length < 40)) issues.push({ key: "figures", level: "blocker" });
  if (!d.steps.some((s) => s.trim())) issues.push({ key: "steps", level: "warning" });
  return issues;
}

export const emptyDraft = (): LessonDraft => ({ title: "", objective: "", plan: [], sections: [{ heading: "", text: "" }], steps: [], example: "", figures: [], glossary: [] });
