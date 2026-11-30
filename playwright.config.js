import { defineConfig } from "@playwright/test";
import { existsSync } from "node:fs";
if (existsSync(".env.test")) process.loadEnvFile(".env.test");
if (process.env.DB_NAME !== "gearloan_test")
  throw new Error("Browser tests require gearloan_test.");
const port = process.env.PORT || 8092;
export default defineConfig({
  testDir: "e2e",
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  use: {
    baseURL: "http://localhost:" + port,
    channel: process.env.PLAYWRIGHT_CHANNEL,
    trace: "retain-on-failure",
  },
  webServer: {
    command: "node backend/src/server.js",
    env: { NODE_ENV: "test" },
    url: "http://localhost:" + port + "/api/v1/health",
    reuseExistingServer: false,
  },
});
