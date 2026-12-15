import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";

const env = {
  ...process.env,
  NODE_ENV: "test",
  APP_ORIGIN: "http://127.0.0.1:18441",
  DB_NAME: "gearloan_test",
  DB_HOST: "127.0.0.1",
  DB_PORT: "33841",
  DB_USER: "bench",
  DB_PASSWORD: "localBenchOnly",
  SESSION_SECRET: randomBytes(32).toString("hex"),
  DEMO_PASSWORD: "BenchmarkLocalOnly",
  TRUST_PROXY: "true",
  ENABLE_API_DOCS: "false",
  LOG_LEVEL: "error",
};

const [file, ...args] = process.argv.slice(2);
const child = spawnSync(process.execPath, [file, ...args], {
  stdio: "inherit",
  env,
});
if (child.error) throw child.error;
process.exitCode = child.status ?? 1;
