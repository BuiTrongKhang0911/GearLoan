const { existsSync, readFileSync, writeFileSync } = require("node:fs");
const { randomBytes } = require("node:crypto");
if (existsSync(".env")) {
  console.log("Existing .env was kept.");
} else {
  const template = readFileSync(".env.example", "utf8");
  const local = template.replace(
    /^(DB_PASSWORD|MYSQL_ROOT_PASSWORD|SESSION_SECRET|DEMO_PASSWORD)=\r?$/gm,
    (_, key) => key + "=" + randomBytes(24).toString("hex"),
  );
  writeFileSync(".env", local, { flag: "wx", mode: 0o600 });
  console.log("Created .env with local credentials.");
}
