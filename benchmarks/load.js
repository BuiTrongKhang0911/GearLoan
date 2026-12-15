import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { once } from "node:events";
import { readFileSync } from "node:fs";
import { promisify } from "node:util";
import { db, Loan } from "../backend/src/models/index.js";
import { app, close, login, save } from "./common.js";

const levels = [10, 50, 100];
const iterations = 3;
const pending = levels.reduce((total, vus) => total + vus * iterations, 0);
const sql = async (query) => (await db.query(query))[0];

async function addBorrowers() {
  await sql(`INSERT INTO users(full_name,email,password_hash,role)
    WITH RECURSIVE s(n) AS (SELECT 1 UNION ALL SELECT n+1 FROM s WHERE n<480)
    SELECT CONCAT('Load ',n),CONCAT('load',n,'@gearloan.test'),password_hash,'MEMBER'
    FROM s JOIN users ON users.email='member@gearloan.test'`);
}

async function seed(size) {
  const extra = size - (await Loan.count());
  assert(extra >= pending);
  await sql(`INSERT INTO loans(equipment_id,borrower_id,purpose,created_at,due_at,status)
    WITH RECURSIVE seq(n) AS (SELECT 1 UNION ALL SELECT n+1 FROM seq WHERE n<${extra - pending})
    SELECT /*+ SET_VAR(cte_max_recursion_depth=100001) */
      1+MOD(n,15),2+MOD(n,2),'Archive',NOW()-INTERVAL (n+72) HOUR,
      NOW()-INTERVAL n HOUR,IF(MOD(n,3)=0,'RETURNED','CANCELLED') FROM seq`);
  for (const [action, hours] of [
    ["APPROVE", 1],
    ["CHECK_OUT", 2],
    ["RETURN_GOOD", 3],
    ["CANCEL", 1],
  ]) {
    const status = action === "CANCEL" ? "CANCELLED" : "RETURNED";
    await sql(`INSERT INTO loan_events(loan_id,actor_id,action,created_at)
      SELECT l.id,IF('${action}'='CANCEL',l.borrower_id,1),'${action}',l.created_at+INTERVAL ${hours} HOUR
      FROM loans l WHERE l.purpose='Archive' AND l.status='${status}'
      AND NOT EXISTS(SELECT 1 FROM loan_events ev WHERE ev.loan_id=l.id AND ev.action='${action}')`);
  }
  await sql(`INSERT INTO loans(equipment_id,borrower_id,purpose,created_at,due_at,status)
    SELECT 1+MOD(id,15),id,'Load ${size}',NOW(),NOW()+INTERVAL 1 DAY,'PENDING'
    FROM users WHERE email LIKE 'load%@gearloan.test' ORDER BY id`);
  assert.equal(await Loan.count(), size);
  return (
    await sql(`SELECT id FROM loans WHERE purpose='Load ${size}' ORDER BY id`)
  ).map((row) => row.id);
}

async function explain(size) {
  const plans = {};
  for (const [name, where] of [
    ["list", ""],
    [
      "search",
      " WHERE e.asset_code LIKE '%Canon%' ESCAPE '!' OR e.name LIKE '%Canon%' ESCAPE '!' OR u.full_name LIKE '%Canon%' ESCAPE '!'",
    ],
    ["filter", " WHERE l.status='RETURNED'"],
  ]) {
    const query =
      "SELECT COUNT(*) AS total FROM loans l JOIN equipment e ON e.id=l.equipment_id JOIN users u ON u.id=l.borrower_id" +
      where;
    const runs = [];
    for (let i = 0; i < 3; i++) {
      const [plan] = await sql("EXPLAIN ANALYZE " + query);
      runs.push(plan.EXPLAIN);
    }
    plans[name] = { query, runs };
  }
  save("plans-" + size, plans);
}

async function runK6(source) {
  const executable = process.env.GEARLOAN_K6_BIN || "docker";
  const args = process.env.GEARLOAN_K6_BIN
    ? ["run", "-q", "-"]
    : ["run", "--rm", "-i", "grafana/k6:1.5.0", "run", "-q", "-"];
  const run = promisify(execFile)(executable, args, { timeout: 960_000 });
  run.child.stdin.end(source);
  const { stdout } = await run;
  return JSON.parse(stdout);
}

const server = app.listen(18441, "127.0.0.1");
try {
  await once(server, "listening");
  assert.equal(await Loan.count(), 9, "Start from a fresh demo seed.");
  await addBorrowers();
  const auth = await login("admin");
  const root = process.env.GEARLOAN_K6_BIN
    ? "http://127.0.0.1:18441/api/v1/"
    : "http://host.docker.internal:18441/api/v1/";
  const template = readFileSync("benchmarks/workload.js", "utf8");
  for (const size of [1000, 10000, 100000]) {
    const queue = await seed(size);
    await explain(size);
    for (const vus of levels) {
      const ids = queue.splice(0, iterations * vus);
      const source = template.replace('"__CONFIG__"', () =>
        JSON.stringify(JSON.stringify({ ...auth, vus, ids, root, iterations })),
      );
      const metrics = await runK6(source);
      const rows =
        await sql(`SELECT l.id,l.status,GROUP_CONCAT(ev.action) actions
        FROM loans l LEFT JOIN loan_events ev ON ev.loan_id=l.id
        WHERE l.id IN (${ids.join(",")}) GROUP BY l.id`);
      const violations =
        ids.length -
        rows.filter(
          (row) => row.status === "REJECTED" && row.actions === "REJECT",
        ).length;
      save(`load-${size}-${vus}`, {
        loans: size,
        vus,
        iterations,
        consistencyViolations: violations,
        metrics,
      });
      console.log(size, vus, metrics.http_reqs, metrics.unexpected, {
        violations,
      });
      assert.equal(metrics.http_reqs.count, vus * iterations * 5);
      assert.equal(metrics.unexpected.rate, 0);
      assert.equal(violations, 0);
    }
  }
} finally {
  server.close();
  await close();
}
