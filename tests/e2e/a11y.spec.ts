import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { signIn } from "./helpers";

const pages = ["/home", "/catalog", "/courses/chem-basics", "/achievements", "/profile", "/lab/atom", "/campus?enter=lab", "/campus?view=3d", "/campus?enter=library&view=3d", "/offline-library"];

for (const theme of ["dark", "light", "contrast"] as const) {
  test(`@a11y axe WCAG A/AA, ${theme} theme, 320 px reflow`, async ({ page, context, baseURL }) => {
    await page.setViewportSize({ width: 320, height: 740 });
    await context.addCookies([{ name: "edulab_display", value: encodeURIComponent(JSON.stringify({ theme })), url: baseURL! }]);
    await page.goto("/sign-in");
    expect((await new AxeBuilder({ page } as never).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations).toEqual([]);
    await signIn(page, "learner@demo.edulab.local");
    for (const url of pages) {
      await page.goto(url);
      await page.waitForLoadState("networkidle");
      const r = await new AxeBuilder({ page } as never).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
      expect(r.violations.map((v) => `${url}: ${v.id}`)).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), `${url} has no horizontal scroll`).toBe(true);
    }
  });
}
