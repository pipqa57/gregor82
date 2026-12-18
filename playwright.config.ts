import {
  defineConfig,
  devices,
} from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",

  timeout: 60000,

  expect: {
    timeout: 15000,
  },

  fullyParallel: false,

  workers: 1,

  retries: process.env.CI ? 1 : 0,

  reporter: [
    ["list"],

    [
      "html",
      {
        outputFolder: "playwright-report",

        open: "never",
      },
    ],
  ],

  use: {
    baseURL: "http://127.0.0.1:3100",

    trace: "retain-on-failure",

    screenshot: "only-on-failure",

    video: "retain-on-failure",

    viewport: {
      width: 1440,
      height: 960,
    },
  },

  projects: [
    {
      name: "chromium",

      use: {
        ...devices["Desktop Chrome"],

        viewport: {
          width: 1440,
          height: 960,
        },
      },
    },

    {
      name: "mobile-chromium",

      use: {
        ...devices["Pixel 7"],
      },
    },
  ],

  webServer: [
    {
      command: "node scripts/qa-server.mjs",

      url: "http://127.0.0.1:4100/api/health",

      reuseExistingServer: false,

      timeout: 90000,
    },

    {
      command:
        "npm run dev --workspace=@orbit/web -- --hostname 127.0.0.1 --port 3100",

      url: "http://127.0.0.1:3100",

      reuseExistingServer: false,

      timeout: 120000,

      env: {
        NEXT_PUBLIC_SERVER_URL:
          "http://127.0.0.1:4100",

        NEXT_PUBLIC_QA: "true",
      },
    },
  ],
});
