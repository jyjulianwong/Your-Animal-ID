import { defineConfig } from "@playwright/test";

// End-to-end against the real backend (tests/e2e/test_server.py on :8000: everything real except
// stand-ins for the two models) and the Vite dev server (:5173, which proxies the API).
export default defineConfig({
  testDir: "./tests/integration",
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: { baseURL: "http://127.0.0.1:5173", viewport: { width: 1280, height: 900 } },
  webServer: [
    {
      command: "uv run --all-extras python -m tests.e2e.test_server",
      cwd: "..",
      url: "http://127.0.0.1:8000/v1/health",
      reuseExistingServer: true,
      timeout: 60_000,
    },
    {
      command: "npm run dev -- --host 127.0.0.1",
      url: "http://127.0.0.1:5173",
      reuseExistingServer: true,
      timeout: 60_000,
    },
  ],
});
