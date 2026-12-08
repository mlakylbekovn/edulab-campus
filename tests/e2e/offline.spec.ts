import { spawn, type ChildProcess } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { chromium, expect, test } from "@playwright/test";
import { signIn } from "./helpers";

/**
 * Real offline: this test runs its own server and stops it (Playwright's offline emulation
 * does not cover service-worker fetches, so it would not prove anything).
 */
const PORT = 3105;
const BASE = `http://localhost:${PORT}`;
let server: ChildProcess | null = null;

async function startServer() {
  server = spawn("npx", ["next", "start", "-p", String(PORT)], {
    stdio: "ignore",
    detached: true,
    env: { ...process.env, BETTER_AUTH_URL: BASE, MAAS_BASE_URL: "", MAAS_API_KEY: "", MAAS_MODEL: "" },
  });
  for (let i = 0; i < 60; i++) {
    try {
      if ((await fetch(BASE + "/offline")).ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error("server did not start");
}
function stopServer() {
  if (server?.pid) process.kill(-server.pid, "SIGTERM");
  server = null;
}
test.afterAll(stopServer);

test("downloaded course opens after a browser restart without network; sign-out removes it", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "edulab-offline-"));
  await startServer();
  let ctx = await chromium.launchPersistentContext(dir, { baseURL: BASE });
  let page = ctx.pages()[0] ?? (await ctx.newPage());
  await signIn(page, "learner@demo.edulab.local");
  await page.goto("/courses/chem-basics");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.getByRole("button", { name: "Офлайн сақтау" }).click();
  await expect(page.getByText(/^Сақталды:/).first()).toBeVisible();
  await ctx.close();

  stopServer();
  ctx = await chromium.launchPersistentContext(dir, { baseURL: BASE });
  page = ctx.pages()[0] ?? (await ctx.newPage());
  await page.goto("/offline-library");
  await page.getByRole("button", { name: /Ашу/ }).first().click();
  await page.getByRole("button", { name: /Оқу.*Атом құрылысы/ }).click();
  await expect(page.getByText("Ядро атомның ортасында орналасқан", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "Сабақты аяқтау" }).click();
  await expect(page.getByText(/серверге жазылмайды/)).toBeVisible();
  await page.goto("/home");
  await expect(page.getByRole("heading", { name: "Желі жоқ" })).toBeVisible();
  await expect(page.getByText("Әлия")).toHaveCount(0);
  await ctx.close();

  await startServer();
  ctx = await chromium.launchPersistentContext(dir, { baseURL: BASE });
  page = ctx.pages()[0] ?? (await ctx.newPage());
  await page.goto("/profile");
  await page.getByRole("button", { name: "Шығу" }).last().click();
  await page.waitForURL("**/sign-in");
  expect(await page.evaluate(async () => (await caches.keys()).filter((k) => k.startsWith("edulab-pkg-")))).toEqual([]);
  await ctx.close();
});
