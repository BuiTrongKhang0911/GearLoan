import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
const env = fileURLToPath(new URL("../.env", import.meta.url));
if (existsSync(env)) process.loadEnvFile(env);
const port = Number(process.env.VITE_PORT ?? 5173);
export default defineConfig({
  plugins: [react(), tailwind()],
  server: {
    host: "localhost",
    port,
    strictPort: true,
    proxy: { "/api": "http://127.0.0.1:" + (process.env.PORT ?? 8080) },
  },
});
