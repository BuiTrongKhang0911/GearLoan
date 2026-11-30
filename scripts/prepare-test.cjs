const { spawnSync } = require("node:child_process");
const { existsSync, readFileSync, writeFileSync } = require("node:fs");
const { randomBytes } = require("node:crypto");
function run(program, args, options = {}) {
  const result = spawnSync(program, args, { stdio: "inherit", ...options });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}
const testEnvironment = {
  ...process.env,
  NODE_ENV: "test",
  DB_NAME: "gearloan_test",
};
if (process.env.CI) {
  if (process.env.DB_NAME !== "gearloan_test")
    throw new Error("CI requires the gearloan_test schema.");
} else {
  process.loadEnvFile(".env");
  const user = process.env.DB_USER;
  if (!/^[A-Za-z0-9_]+$/.test(user))
    throw new Error("Test setup requires a simple DB_USER.");
  run(
    "docker",
    [
      "compose",
      "exec",
      "-T",
      "db",
      "sh",
      "-c",
      'export MYSQL_PWD="$MYSQL_ROOT_PASSWORD"; exec mysql -u root',
    ],
    {
      input:
        "CREATE DATABASE IF NOT EXISTS gearloan_test CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;\n" +
        "GRANT ALL ON gearloan_test.* TO '" +
        user +
        "'@'%';\n",
      stdio: ["pipe", "inherit", "inherit"],
    },
  );
  if (!existsSync(".env.test")) {
    const values = readFileSync(".env", "utf8")
      .replace(/^DB_NAME=.*$/m, "DB_NAME=gearloan_test")
      .replace(/^PORT=.*$/m, "PORT=8092")
      .replace(/^APP_ORIGIN=.*$/m, "APP_ORIGIN=http://localhost:8092")
      .replace(/^LOG_LEVEL=.*$/m, "LOG_LEVEL=error")
      .replace(
        /^DEMO_PASSWORD=.*$/m,
        "DEMO_PASSWORD=" + randomBytes(24).toString("hex"),
      );
    writeFileSync(".env.test", values, { flag: "wx", mode: 0o600 });
  }
}
for (const script of ["db:migrate", "db:seed:all"])
  run(process.execPath, ["node_modules/sequelize-cli/lib/sequelize", script], {
    env: testEnvironment,
  });
