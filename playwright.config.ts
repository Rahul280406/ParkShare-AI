import { defineConfig, devices } from "@playwright/test";

// Starts the production build with its own empty demo database in .data/e2e.
export default defineConfig({
  testDir: "tests/e2e", timeout: 45_000, expect: { timeout: 10_000 }, workers: 1, reporter: [["list"]],
  use: {
    baseURL: "http://localhost:3100", ...devices["Desktop Chrome"], viewport: { width: 1360, height: 860 }, channel: process.env.PW_CHANNEL,
    launchOptions: { args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] }, trace: "retain-on-failure",
  },
  webServer: {
    command: "node -e \"require('fs').rmSync('.data/e2e',{recursive:true,force:true})\" && npm run start -- -p 3100",
    url: "http://localhost:3100/api/health", timeout: 60_000, reuseExistingServer: false,
    env: { PARKSHARE_DATA_DIR: ".data/e2e", DATABASE_URL: "", NEXT_PUBLIC_SUPABASE_URL: "", RECOMMENDER_URL: process.env.RECOMMENDER_URL ?? "", GEOCODER_URL: "" },
  },
});
