import { expect, test } from "@playwright/test";
import { activate, signIn } from "./helpers";

test("3D campus: building labels are real buttons, a room opens and leads to its object", async ({ page }) => {
  await signIn(page, "learner@demo.edulab.local");
  await page.goto("/campus?view=3d");
  const webgl = await page.evaluate(() => !!document.createElement("canvas").getContext("webgl2"));
  test.skip(!webgl, "no WebGL in this browser");

  // Every interior building has a keyboard-reachable label on the model.
  const enterLab = page.getByRole("button", { name: "Кіру: Зертхана" });
  await expect(enterLab).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole("button", { name: /^Кіру: / })).toHaveCount(4);

  await activate(page, enterLab);
  await expect(page).toHaveURL(/enter=lab/);
  const atom = page.getByRole("button", { name: /Атом моделі/ }).first();
  await expect(atom).toBeVisible({ timeout: 30_000 });

  await activate(page, page.getByRole("button", { name: /Кампусқа оралу/ }));
  await expect(page).not.toHaveURL(/enter=/);
  await expect(page.getByRole("button", { name: "Кіру: Кітапхана" })).toBeVisible({ timeout: 30_000 });
});
