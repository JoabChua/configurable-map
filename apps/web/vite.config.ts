import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // Same origin in development, so the API needs no CORS setup.
  server: { proxy: { "/api": process.env.API_URL ?? "http://127.0.0.1:3001" } },
  test: { environment: "node" },
});
