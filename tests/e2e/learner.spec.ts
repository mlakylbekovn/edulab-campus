import { expect, test } from "@playwright/test";
import { activate, choose, press, signIn } from "./helpers";

test("learner: course → lesson → tutor → quiz, keyboard only, no answer keys before submit", async ({ page }) => {
  await signIn(page, "learner@demo.edulab.local");
  await page.goto("/courses/chem-basics");
  await page.getByRole("heading", { name: "Химия негіздері" }).waitFor();
  const enroll = page.getByRole("button", { name: "Жазылу" });
  if (await enroll.count()) await press(page, enroll);
  await press(page, page.getByRole("link", { name: /Атом құрылысы/ }).first());
  await page.waitForURL(/lessons\//);

  await press(page, page.getByRole("tab", { name: "AI-тьютор" }));
  await page.getByLabel("Сіздің сұрағыңыз").fill("Протон деген не?");
  await page.keyboard.press("Enter");
  await expect(page.getByText("[Тест-мок]").first()).toBeVisible();

  await press(page, page.getByRole("tab", { name: "AI-тест" }));
  const quizResponse = page.waitForResponse((r) => r.url().endsWith("/api/quiz") && r.request().method() === "POST");
  await press(page, page.getByRole("button", { name: /AI-тест жасау/ }));
  const body = await (await quizResponse).text();
  expect(body).not.toContain("correctIndex");
  expect(await page.content()).not.toContain("correctIndex");

  const picks = ["Оң (+1)", "Ядрода", "Теріс (−1)", "Протондар санын", "6"];
  for (let i = 0; i < picks.length; i++) {
    const group = page.locator("fieldset", { has: page.locator("legend", { hasText: `${i + 1}-сұрақ, барлығы 5` }) });
    await choose(page, group.getByRole("radio", { name: picks[i], exact: true }));
    if (i < picks.length - 1) {
      const nextLegend = page.locator("legend", { hasText: `${i + 2}-сұрақ, барлығы 5` });
      await expect(async () => {
        if (!(await nextLegend.isVisible())) await press(page, page.getByRole("button", { name: "Келесі", exact: true }).last());
        await expect(nextLegend).toBeVisible({ timeout: 2000 });
      }).toPass({ timeout: 15000 });
    }
  }
  await activate(page, page.getByRole("button", { name: "Жауаптарды жіберу" }));
  await expect(page.getByRole("heading", { name: "Нәтиже: 5 / 5" })).toBeVisible();
});

test("learner cannot open another class room or the teacher area", async ({ page, request }) => {
  await signIn(page, "learner2@demo.edulab.local");
  await page.goto("/teacher");
  await expect(page).toHaveURL(/forbidden/);
  await page.goto("/admin");
  await expect(page).toHaveURL(/forbidden/);
  const r = await page.request.get("/api/quiz/attempts/00000000-0000-4000-8000-000000000000/submit");
  expect([404, 405]).toContain(r.status());
  void request;
});
