import { defineConfig } from "@playwright/test";

/**
 * E2E against a production build with seeded local demo data (`npm run build && npm run db:seed`).
 * AI calls go to the TEST-ONLY mock in tests/mocks (never presented as Huawei MaaS).
 */
const PORT = Number(process.env.E2E_PORT ?? 3005);
const env = {
  MAAS_BASE_URL: "http://127.0.0.1:4010/v1",
  MAAS_API_KEY: "test-key",
  MAAS_MODEL: "mock-model",
  // Better Auth checks the request origin against this URL.
  BETTER_AUTH_URL: `http://localhost:${PORT}`,
};

export default defineConfig({
  testDir: "tests/e2e",
  globalSetup: "./tests/e2e/global-setup.ts",
  timeout: 90_000,
  workers: 1,
  use: { baseURL: `http://localhost:${PORT}`, locale: "kk-KZ" },
  webServer: [
    { command: "node tests/mocks/mock-maas.mjs", port: 4010, reuseExistingServer: true },
    { command: `npx next start -p ${PORT}`, port: PORT, reuseExistingServer: true, env },
  ],
});
