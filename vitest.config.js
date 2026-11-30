import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
export default defineConfig({
  plugins: [react()],
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: "unit",
          include: [
            "backend/tests/unit/**/*.test.js",
            "frontend/tests/**/*.test.jsx",
          ],
        },
      },
      {
        extends: true,
        test: {
          name: "integration",
          include: ["backend/tests/integration/**/*.test.js"],
        },
      },
    ],
  },
});
