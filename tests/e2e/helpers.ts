import { expect, type Page } from "@playwright/test";

export const DEMO_PASSWORD = process.env.SEED_DEMO_PASSWORD || "demo-password-123";

/**
 * Better Auth allows 3 sign-ins per 10 s per client IP (brute-force protection, kept on in tests).
 * When the limit is hit, wait for the window and try once more.
 */
export async function signIn(page: Page, email: string, password = DEMO_PASSWORD) {
  for (let attempt = 0; attempt < 2; attempt++) {
    await page.goto("/sign-in");
    const submit = page.locator("form button[type=submit]");
    await expect(submit).toBeEnabled();
    await page.getByLabel("Электрондық пошта").fill(email);
    await page.getByLabel("Құпиясөз", { exact: true }).fill(password);
    const res = page.waitForResponse((r) => r.url().includes("/api/auth/sign-in/email"));
    await page.keyboard.press("Enter");
    const status = (await res).status();
    if (status !== 200) console.log(`sign-in ${email}: HTTP ${status} (attempt ${attempt + 1})`);
    if (status === 429) {
      await page.waitForTimeout(11_000);
      continue;
    }
    if (status !== 200) throw new Error(`sign-in failed with HTTP ${status}`);
    await page.waitForURL("**/home");
    return;
  }
  throw new Error("sign-in rate limited twice");
}

/** Activates a control with the keyboard only (no pointer events). */
export async function press(page: Page, locator: ReturnType<Page["locator"]>, key = "Enter") {
  await locator.focus();
  await page.keyboard.press(key);
}

/** Selects a radio with Space and confirms the selection was applied (React may re-render in between). */
export async function choose(page: Page, radio: ReturnType<Page["locator"]>) {
  await expect(async () => {
    if (!(await radio.isChecked())) await press(page, radio, "Space");
    await expect(radio).toBeChecked({ timeout: 1000 });
  }).toPass({ timeout: 15_000 });
}

/** Presses Enter on a button once it is enabled. */
export async function activate(page: Page, button: ReturnType<Page["locator"]>) {
  await expect(button).toBeEnabled();
  await press(page, button);
}
