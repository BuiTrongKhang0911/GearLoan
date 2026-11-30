const path = require("node:path");
const { existsSync } = require("node:fs");
const file = path.resolve(
  __dirname,
  "../../",
  process.env.NODE_ENV === "test" ? ".env.test" : ".env",
);
if (existsSync(file)) process.loadEnvFile(file);
const config = {
  username: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 3307),
  dialect: "mysql",
  timezone: "+00:00",
  logging: false,
  seederStorage: "sequelize",
};
module.exports = { development: config, test: config, production: config };
