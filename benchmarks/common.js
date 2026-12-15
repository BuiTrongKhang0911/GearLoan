import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import supertest from "supertest";
import { createApp } from "../backend/src/app.js";
import { env } from "../backend/src/config/env.js";
import { db } from "../backend/src/models/index.js";
assert(
  env.NODE_ENV === "test" &&
    env.DB_NAME === "gearloan_test" &&
    env.DB_HOST === "127.0.0.1" &&
    env.DB_PORT === 33841 &&
    env.DB_USER === "bench",
);
export const { app, store } = createApp();
export const save = (name, data) =>
  writeFileSync(
    join(
      process.env.GEARLOAN_BENCH_RESULTS || "benchmarks/results",
      name + ".json",
    ),
    JSON.stringify(data, null, 2) + "\n",
  );
export async function login(name) {
  const agent = supertest.agent(app);
  const token = (await agent.get("/api/v1/auth/csrf").expect(200)).body.data
    .csrfToken;
  const res = await agent
    .post("/api/v1/auth/login")
    .set("X-CSRF-Token", token)
    .send({
      email: name + "@gearloan.test",
      password: process.env.DEMO_PASSWORD,
    })
    .expect(200);
  return {
    cookie: res.headers["set-cookie"][0].split(";")[0],
    csrf: res.body.data.csrfToken,
  };
}
export async function close() {
  await Promise.all([store.close(), db.close()]);
}
