import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { cpus, platform, release, totalmem } from "node:os";
import { relative } from "node:path";
import { setTimeout } from "node:timers/promises";
import { createConnection } from "mysql2/promise";

const containerName = "gearloan-benchmark";
const mysqlImage = "mysql:8.4";
const results = process.env.GEARLOAN_BENCH_RESULTS || "benchmarks/results";

function run(program, args) {
  const child = spawnSync(program, args, { stdio: "inherit" });
  if (child.error) throw child.error;
  if (child.status !== 0)
    throw new Error(program + " exited with status " + child.status);
}
const node = (...args) => run(process.execPath, args);
const bench = (...args) => node("benchmarks/env.js", ...args);
const get = (program, args) =>
  execFileSync(program, args, { encoding: "utf8" }).trim();

async function mysqlVersion() {
  for (let i = 0; i < 60; i++) {
    let connection;
    try {
      connection = await createConnection({
        host: "127.0.0.1",
        port: 33841,
        user: "bench",
        database: "gearloan_test",
        password: "localBenchOnly",
        connectTimeout: 1000,
      });
      const [[row]] = await connection.query("SELECT VERSION() AS version");
      return row.version;
    } catch (error) {
      if (i === 59) throw error;
      await setTimeout(1000);
    } finally {
      await connection?.end();
    }
  }
}

run("docker", [
  "run",
  "--detach",
  "--rm",
  "--name",
  containerName,
  "--publish",
  "127.0.0.1:33841:3306",
  "--env",
  "MYSQL_RANDOM_ROOT_PASSWORD=yes",
  "--env",
  "MYSQL_DATABASE=gearloan_test",
  "--env",
  "MYSQL_USER=bench",
  "--env",
  "MYSQL_PASSWORD=localBenchOnly",
  mysqlImage,
]);

try {
  mkdirSync(results, { recursive: true });
  const mysql = await mysqlVersion();
  const k6 = process.env.GEARLOAN_K6_BIN
    ? get(process.env.GEARLOAN_K6_BIN, ["version"])
    : get("docker", ["run", "--rm", "grafana/k6:1.5.0", "version"]);
  const metadata = {
    startedAt: new Date().toISOString(),
    applicationCommit: get("git", ["rev-parse", "HEAD"]),
    host: {
      platform: platform(),
      release: release(),
      cpu: cpus()[0].model,
      logicalCpus: cpus().length,
      ramBytes: totalmem(),
    },
    node: process.version,
    mysql,
    mysqlImage: get("docker", [
      "image",
      "inspect",
      "--format",
      "{{.Id}}",
      mysqlImage,
    ]),
    k6,
  };
  writeFileSync(
    results + "/environment.json",
    JSON.stringify(metadata, null, 2) + "\n",
  );

  node("node_modules/vite/bin/vite.js", "build", "frontend");
  for (const task of ["db:migrate", "db:seed:all"]) {
    bench("node_modules/sequelize-cli/lib/sequelize", task);
  }
  bench(
    "node_modules/vitest/vitest.mjs",
    "run",
    "--coverage",
    "--coverage.reporter=json-summary",
    "--coverage.reporter=text-summary",
    "--coverage.include=backend/src/**/*.js",
    "--coverage.include=frontend/src/**/*.{js,jsx}",
    "--testTimeout=60000",
    "--hookTimeout=60000",
  );
  const coverage = JSON.parse(
    readFileSync("coverage/coverage-summary.json", "utf8"),
  );
  const entries = Object.entries(coverage).map(([key, value]) => [
    key === "total" ? key : relative(process.cwd(), key).replaceAll("\\", "/"),
    value,
  ]);
  writeFileSync(
    results + "/coverage.json",
    JSON.stringify(Object.fromEntries(entries), null, 2) + "\n",
  );
  for (const file of ["concurrency", "frontend", "load"]) {
    bench(`benchmarks/${file}.js`);
  }
} finally {
  run("docker", ["stop", containerName]);
}
