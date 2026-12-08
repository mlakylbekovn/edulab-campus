import { expect, test } from "@playwright/test";
import { press, signIn } from "./helpers";

test("teacher builds, publishes and assigns a lesson with the keyboard; learner answers; teacher gives feedback", async ({ page, browser, baseURL }) => {
  const stamp = Date.now().toString(36);
  await signIn(page, "teacher@demo.edulab.local");
  await page.goto("/teacher/courses");
  await page.getByLabel("Курс атауы").fill(`E2E курс ${stamp}`);
  await press(page, page.getByRole("button", { name: "Курс жасау" }));
  await page.waitForURL(/teacher\/courses\/[0-9a-f-]{36}/);
  await page.getByLabel("Жаңа сабақ атауы").fill("Атом құрылысы");
  await press(page, page.getByRole("button", { name: "Сабақ қосу" }));
  await page.waitForURL(/teacher\/lessons\//);
  const lessonId = page.url().split("/").pop()!.split("?")[0];

  await press(page, page.getByRole("button", { name: "AI-жоба алу" }));
  await expect(page.getByRole("heading", { name: "AI ұсынысы (тексеріңіз)" }).first()).toBeFocused();
  await press(page, page.getByRole("button", { name: "Редакторға қою" }));
  const objective = page.getByLabel("Сабақ мақсаты");
  await objective.focus();
  await page.keyboard.press("End");
  await page.keyboard.type(" (тексерілді)");
  await expect(page.getByText(/Жоба сақталды/)).toBeVisible();
  await expect(objective).toBeFocused();
  await press(page, page.getByRole("button", { name: "Сабақты жариялау" }));
  await expect(page.getByText("Жарияланды")).toBeVisible();

  await page.goto("/teacher/classes");
  await press(page, page.getByRole("link", { name: /Ашу.*7А/ }));
  await page.getByLabel("Сабақ", { exact: true }).selectOption(lessonId);
  await page.getByLabel("Тапсырма атауы").fill(`E2E ${stamp}`);
  await press(page, page.getByRole("radio", { name: "Мәтіндік жауап" }), "Space");
  await press(page, page.getByRole("button", { name: "Тапсырма беру" }));
  await expect(page.getByText("Тапсырма берілді")).toBeVisible();
  const classUrl = page.url();

  const learner = await (await browser.newContext({ baseURL })).newPage();
  await signIn(learner, "learner@demo.edulab.local");
  await learner.goto(`/lessons/${lessonId}`);
  const panel = learner.locator("section", { hasText: `E2E ${stamp}` }).first();
  await panel.getByLabel("Жазбаша жауабыңыз").fill("Протон +1, электрон −1.");
  await press(learner, panel.getByRole("button", { name: "Жауапты жіберу" }));
  await expect(panel.getByText("Жауап жіберілді")).toBeVisible();

  await page.goto(classUrl);
  const item = page.locator("article", { hasText: `E2E ${stamp}` });
  await press(page, item.getByRole("button", { name: "Үлгі 1" }));
  await press(page, item.getByRole("button", { name: "Кері байланыс жіберу" }));
  await expect(item.getByText("Кері байланыс жіберілді")).toBeVisible();

  await learner.reload();
  await expect(learner.getByText("Жақсы жұмыс!").first()).toBeVisible();
});
