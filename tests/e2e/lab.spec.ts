import { expect, test } from "@playwright/test";
import { activate, choose, press, signIn } from "./helpers";

test("atom lab in 2D with the keyboard: wrong answers are not penalised, completion is server-checked", async ({ page }) => {
  await signIn(page, "learner@demo.edulab.local");
  await page.goto("/lab/atom");
  await page.getByRole("heading", { name: "Зертхана: атом құрылысы" }).waitFor();
  await choose(page, page.getByRole("radio", { name: "Нейтрон" }));
  await activate(page, page.getByRole("button", { name: "Тексеру" }));
  await expect(page.getByText(/Әзірге дұрыс емес/)).toBeVisible();
  const answers = ["Протон", "Электрон", "Нейтрон", "Протон", "Электрон"];
  for (let i = 0; i < answers.length; i++) {
    await expect(page.getByText(`${i + 1}-тапсырма, барлығы 5`)).toBeVisible();
    await choose(page, page.getByRole("radio", { name: answers[i] }));
    await activate(page, page.getByRole("button", { name: "Тексеру" }));
    await expect(page.getByText("✓ Дұрыс!")).toBeVisible();
    if (i < answers.length - 1) await activate(page, page.getByRole("button", { name: "Келесі", exact: true }));
  }
  await activate(page, page.getByRole("button", { name: "Зертхананы аяқтау" }));
  await expect(page.getByText(/Зертхана аяқталды/)).toBeVisible();
});
