import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests",
  use: {
    baseURL: "http://localhost:1420",
    channel: "msedge",
    viewport: { width: 1360, height: 830 },
  },
  webServer: {
    command: "npm run dev",
    url: "http://localhost:1420",
    reuseExistingServer: false,
  },
  timeout: 18000,
});
