import {
  defineConfig,
  devices
} from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",

  timeout: 45000,

  expect: {
    timeout: 25000
  },

  workers: 1,

  retries: process.env.CI ? 1 : 0,

  reporter: [
    ["list"],
    ["html", { open: "never" }]
  ],

  use: {
    baseURL: "http://127.0.0.1:3100",

    trace: "retain-on-failure",
    screenshot: "only-on-failure",

    video: "retain-on-failure"
  },

  projects: [
    {
      name: "desktop-chromium",

      use: {
        ...devices["Desktop Chrome"],

        viewport: {
          width: 1440,
          height: 960
        },

        launchOptions: {
          args: [
            "--enable-webgl",
            "--use-angle=swiftshader",
            "--enable-unsafe-swiftshader"
          ]
        }
      }
    },

    {
      name: "mobile-chromium",

      use: {
        ...devices["Pixel 7"]
      }
    }
  ],

  webServer: {
    command: "npm run dev:e2e",

    url: "http://127.0.0.1:3100/api/health",

    reuseExistingServer: false,

    timeout: 180000,

    env: {
      PORT: "3100",
      HOST: "127.0.0.1",

      DATABASE_URL: "file:./e2e.db"
    }
  }
});
