const { defineConfig } = require("@playwright/test");

module.exports = defineConfig({
  testDir: "./tests",
  testMatch: "**/*.spec.cjs",
  workers: 1,
  timeout: 120000,
  expect: { timeout: 5000 },
  reporter: "list",
  use: {
    headless: true,
    viewport: { width: 1440, height: 1000 },
    actionTimeout: 10000,
    navigationTimeout: 30000,
    channel: process.env.PLAYWRIGHT_CHANNEL,
    launchOptions: { args: ["--mute-audio"] }
  }
});
