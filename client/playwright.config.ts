import { defineConfig } from "@playwright/test";

// End-to-end against the real backend (tests/e2e/test_server.py: everything real except
// stand-ins for the two models) and the Vite dev server, which proxies the API. Their ports
// differ from the usual dev ones (:8000, :5173) on purpose: a dev server holding the real
// model keys must never be picked up by a test run.
const API = 8001;
const WEB = 5174;

export default defineConfig({
  testDir: "./tests/integration",
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: { baseURL: `http://127.0.0.1:${WEB}`, viewport: { width: 1280, height: 900 } },
  webServer: [
    {
      command: "uv run --all-extras python -m tests.e2e.test_server",
      cwd: "..",
      env: { YAID_E2E_PORT: String(API) },
      url: `http://127.0.0.1:${API}/v1/health`,
      // Never reuse: a stand-in left running from before a change to the API would silently
      // test the old behaviour. A leftover on this port now fails the run instead.
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      command: `npx vite --host 127.0.0.1 --port ${WEB} --strictPort`,
      env: { YAID_API_URL: `http://127.0.0.1:${API}` },
      url: `http://127.0.0.1:${WEB}`,
      reuseExistingServer: true,
      timeout: 60_000,
    },
  ],
});
