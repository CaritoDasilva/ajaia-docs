import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  use: {
    baseURL: "http://localhost:3100",
    launchOptions: process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {},
  },
  webServer: {
    command: "npm run build && npm start -- --port 3100",
    url: "http://localhost:3100",
    env: { TURSO_DATABASE_URL: "file:e2e.db" },
    reuseExistingServer: false,
    timeout: 180_000,
  },
});
