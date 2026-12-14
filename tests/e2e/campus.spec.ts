import { expect, test } from "@playwright/test";
import { activate, signIn } from "./helpers";

test("3D campus: walking controls, building labels as real buttons, a room opens and leads to its object", async ({ page }) => {
  await signIn(page, "learner@demo.edulab.local");
  await page.goto("/campus?view=3d");
  const webgl = await page.evaluate(() => !!document.createElement("canvas").getContext("webgl2"));
  test.skip(!webgl, "no WebGL in this browser");

  // Walk mode (default): the on-screen arrows are real buttons.
  const walk = page.getByRole("button", { name: "Жүру", exact: true });
  await expect(walk).toHaveAttribute("aria-pressed", "true", { timeout: 30_000 });
  await expect(page.getByRole("button", { name: "Алға" })).toBeVisible();

  // "Look around": the whole campus with a label on every building.
  await activate(page, page.getByRole("button", { name: "Шолу", exact: true }));
  await expect(page.getByRole("button", { name: "Алға" })).toHaveCount(0);
  const enterLab = page.getByRole("button", { name: "Кіру: Зертхана" });
  await expect(enterLab).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole("button", { name: /^Кіру: / })).toHaveCount(4);

  await activate(page, enterLab);
  await expect(page).toHaveURL(/enter=lab/);
  await expect(page.getByRole("button", { name: /Атом моделі/ }).first()).toBeVisible({ timeout: 30_000 });

  await activate(page, page.getByRole("button", { name: /Кампусқа оралу/ }));
  await expect(page).not.toHaveURL(/enter=/);
  await expect(page.getByRole("button", { name: "Кіру: Кітапхана" })).toBeVisible({ timeout: 30_000 });

  await activate(page, walk);
  await expect(page.getByRole("button", { name: "Алға" })).toBeVisible();
});
