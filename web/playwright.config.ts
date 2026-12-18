import path from "node:path";
import { defineConfig, devices } from "@playwright/test";

const PORT = 3210;
const DOWN_PORT = 3211;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const DOWN_URL = `http://127.0.0.1:${DOWN_PORT}`;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: [["list"]],
  expect: { timeout: 7_000 },
  use: {
    baseURL: BASE_URL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1440, height: 1000 },
      },
    },
  ],
  webServer: [
    {
      command: `PORT=${PORT} npm start`,
      url: BASE_URL,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
      stdout: "ignore",
      stderr: "pipe",
    },
    {
      command: `PORT=${DOWN_PORT} npm start`,
      url: DOWN_URL,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
      stdout: "ignore",
      stderr: "pipe",
      env: {
        ...(process.env as Record<string, string>),
        PORT: String(DOWN_PORT),
        RESULTS_DB_PATH: path.resolve(process.cwd(), "e2e-missing-results.db"),
      },
    },
  ],
});
