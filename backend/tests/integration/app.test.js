import { randomUUID } from "node:crypto";
import supertest from "supertest";
import { afterAll, beforeAll, expect, test } from "vitest";
import { createApp } from "../../src/app.js";
import { env } from "../../src/config/env.js";
import {
  db,
  Equipment,
  Loan,
  LoanEvent,
  User,
} from "../../src/models/index.js";
if (env.DB_NAME !== "gearloan_test")
  throw new Error("Integration tests require gearloan_test.");
const { app, store } = createApp();
let admin, member, other, category;
const items = [];
const users = [];
const now = () => new Date(Date.now() + 86_400_000).toISOString();
const get = (client, path) => client.agent.get("/api/v1" + path);
function change(client, method, path, body) {
  const req = client.agent[method]("/api/v1" + path).set(
    "X-CSRF-Token",
    client.csrf,
  );
  return body === undefined ? req : req.send(body);
}
async function login(name, password = process.env.DEMO_PASSWORD) {
  const agent = supertest.agent(app);
  const csrf = (await get({ agent }, "/auth/csrf").expect(200)).body.data
    .csrfToken;
  const {
    body: { data },
  } = await change({ agent, csrf }, "post", "/auth/login", {
    email: name + "@gearloan.test",
    password,
  }).expect(200);
  return { agent, csrf: data.csrfToken, id: data.user.id };
}
async function addItem() {
  const response = await change(admin, "post", "/equipment", {
    categoryId: category,
    assetCode: "IT-" + randomUUID().slice(0, 8),
    name: "Integration equipment",
  }).expect(201);
  items.push(response.body.data.id);
  return response.body.data.id;
}
const request = (client, id, extra = {}) =>
  change(client, "post", "/loans", {
    equipmentId: id,
    purpose: "Integration test",
    dueAt: now(),
    ...extra,
  });
const perform = (client, id, action, note) =>
  change(client, "post", "/loans/" + id + "/actions", { action, note });
beforeAll(async () => {
  await store.onReady();
  [admin, member, other] = await Promise.all(
    ["admin", "member", "member2"].map((name) => login(name)),
  );
  category = (await get(admin, "/categories").expect(200)).body.data[0].id;
});
afterAll(async () => {
  if (items.length) {
    const loans = await Loan.findAll({
      where: { equipmentId: items },
      attributes: ["id"],
    });
    if (loans.length)
      await LoanEvent.destroy({
        where: { loanId: loans.map((loan) => loan.id) },
      });
    await Loan.destroy({ where: { equipmentId: items } });
    await Equipment.destroy({ where: { id: items } });
  }
  if (users.length) await User.destroy({ where: { id: users } });
  await Promise.allSettled([store.close(), db.close()]);
});
test("auth gates, strict input, and member ownership", async () => {
  const id = await addItem();
  await member.agent.post("/api/v1/loans").send({}).expect(403);
  await request(member, id, { borrowerId: other.id }).expect(400);
  await request(member, id, { dueAt: "2026-01-01T10:00:00" }).expect(400);
  await request(member, id, {
    dueAt: new Date(Date.now() + 15 * 86_400_000).toISOString(),
  }).expect(400);
  const row = (await request(member, id).expect(201)).body.data;
  await get(other, "/loans/" + row.id).expect(404);
  await get(other, "/loans/" + row.id + "/events").expect(404);
  await get(member, "/users").expect(403);
  await get(member, "/loans?borrowerId=" + other.id).expect(403);
  await perform(member, row.id, "APPROVE").expect(403);
  await perform(admin, row.id, "INVALID_ACTION").expect(400);
  await change(admin, "patch", "/users/" + member.id, {
    isActive: false,
  }).expect(409);
  await change(admin, "patch", "/equipment/" + id, {
    operationalStatus: "RETIRED",
  }).expect(409);
});
test("a member can only create one simultaneous pending request", async () => {
  const id = await addItem();
  const responses = await Promise.all([
    request(member, id),
    request(member, id),
  ]);
  expect(responses.map((res) => res.status).sort()).toEqual([201, 409]);
  expect(responses.find((res) => res.status === 409).body.error.code).toBe(
    "DUPLICATE_PENDING_REQUEST",
  );
});
test("concurrent approval, checkout, and return commit once per action", async () => {
  const id = await addItem();
  const [first, second] = await Promise.all([
    request(member, id).expect(201),
    request(other, id).expect(201),
  ]);
  const responses = await Promise.all(
    [first, second].map((res) => perform(admin, res.body.data.id, "APPROVE")),
  );
  expect(responses.map((res) => res.status).sort()).toEqual([200, 409]);
  const approved = responses.find((res) => res.status === 200).body.data;
  const otherLoan =
    first.body.data.id === approved.id
      ? second.body.data.id
      : first.body.data.id;
  expect(
    (await get(admin, "/loans/" + otherLoan).expect(200)).body.data.status,
  ).toBe("PENDING");
  await change(admin, "patch", "/equipment/" + id, {
    operationalStatus: "MAINTENANCE",
  }).expect(409);
  const checkout = await Promise.all([
    perform(admin, approved.id, "CHECK_OUT"),
    perform(admin, approved.id, "CHECK_OUT"),
  ]);
  expect(checkout.map((res) => res.status).sort()).toEqual([200, 409]);
  await perform(admin, approved.id, "RETURN_DAMAGED").expect(400);
  const returns = await Promise.all([
    perform(admin, approved.id, "RETURN_DAMAGED", "Connector needs repair."),
    perform(admin, approved.id, "RETURN_DAMAGED", "Connector needs repair."),
  ]);
  expect(returns.map((res) => res.status).sort()).toEqual([200, 409]);
  const returned = returns.find((res) => res.status === 200);
  const history = (
    await get(admin, "/loans/" + approved.id + "/events").expect(200)
  ).body.data;
  expect(history.map(({ action }) => action)).toEqual([
    "REQUESTED",
    "APPROVE",
    "CHECK_OUT",
    "RETURN_DAMAGED",
  ]);
  expect(returned.body.data).toMatchObject({
    status: "RETURNED",
    returnCondition: "DAMAGED",
  });
  expect(
    (await get(member, "/equipment/" + id).expect(200)).body.data.availability,
  ).toBe("MAINTENANCE");
  await perform(admin, approved.id, "RETURN_GOOD").expect(409);
  await perform(admin, otherLoan, "APPROVE").expect(409);
  await request(member, id).expect(409);
  await perform(
    admin,
    otherLoan,
    "REJECT",
    "Equipment is being repaired.",
  ).expect(200);
  await change(admin, "patch", "/equipment/" + id, {
    operationalStatus: "READY",
  }).expect(200);
});
test("database generated index rejects a second active loan", async () => {
  const id = await addItem();
  const fields = {
    equipmentId: id,
    purpose: "Constraint test",
    dueAt: new Date(now()),
    createdAt: new Date(),
    status: "APPROVED",
  };
  await Loan.create({ ...fields, borrowerId: member.id });
  await expect(
    Loan.create({ ...fields, borrowerId: other.id }),
  ).rejects.toMatchObject({ name: "SequelizeUniqueConstraintError" });
});
test("a failed history insert rolls back both a damaged return and equipment status", async () => {
  const id = await addItem();
  const row = (await request(member, id).expect(201)).body.data;
  await perform(admin, row.id, "APPROVE").expect(200);
  await perform(admin, row.id, "CHECK_OUT").expect(200);
  await db.query(`ALTER TABLE loan_events ADD CONSTRAINT ck_test_return_failure
    CHECK (loan_id <> ${row.id} OR action <> 'RETURN_DAMAGED')`);
  try {
    await perform(
      admin,
      row.id,
      "RETURN_DAMAGED",
      "Equipment requires repair.",
    ).expect(500);
    expect(
      (await get(admin, "/loans/" + row.id).expect(200)).body.data.status,
    ).toBe("BORROWED");
    expect(
      (await get(admin, "/equipment/" + id).expect(200)).body.data
        .operationalStatus,
    ).toBe("READY");
  } finally {
    await db.query("ALTER TABLE loan_events DROP CHECK ck_test_return_failure");
  }
});
test("expired approval or checkout fails, late returns and reserve cancellation work", async () => {
  const id = await addItem();
  const expired = await Loan.create({
    equipmentId: id,
    borrowerId: member.id,
    purpose: "Past request",
    status: "PENDING",
    createdAt: new Date(Date.now() - 3_600_000),
    dueAt: new Date(Date.now() - 1000),
  });
  await perform(admin, expired.id, "APPROVE").expect(409);
  await perform(member, expired.id, "CANCEL").expect(200);
  const row = (await request(member, id).expect(201)).body.data;
  await perform(admin, row.id, "APPROVE").expect(200);
  await perform(member, row.id, "CANCEL").expect(200);
  expect(
    (await get(member, "/equipment/" + id).expect(200)).body.data.availability,
  ).toBe("AVAILABLE");
  const late = await Loan.create({
    equipmentId: id,
    borrowerId: other.id,
    purpose: "Past checkout",
    status: "APPROVED",
    createdAt: new Date(Date.now() - 3_600_000),
    dueAt: new Date(Date.now() - 1000),
  });
  await perform(admin, late.id, "CHECK_OUT").expect(409);
  await late.update({ status: "BORROWED" });
  expect(
    (await get(admin, "/loans?overdue=true&equipmentId=" + id).expect(200)).body
      .meta.total,
  ).toBe(1);
  await perform(admin, late.id, "RETURN_GOOD").expect(200);
});
test("password reset and deactivation invalidate existing member sessions", async () => {
  const name = "integration-" + randomUUID().slice(0, 8);
  const password = "IntegrationPasswordOne";
  const profile = (
    await change(admin, "post", "/users", {
      fullName: "Test member",
      email: name + "@gearloan.test",
      password,
    }).expect(201)
  ).body.data;
  users.push(profile.id);
  const current = await login(name, password);
  const next = "IntegrationPasswordTwo";
  await change(admin, "patch", "/users/" + profile.id, {
    password: next,
  }).expect(200);
  await get(current, "/auth/me").expect(401);
  const stillActive = await login(name, next);
  await change(admin, "patch", "/users/" + profile.id, {
    isActive: false,
  }).expect(200);
  await get(stillActive, "/auth/me").expect(401);
  const separate = await login("member");
  await change(separate, "post", "/auth/logout").expect(204);
  await get(separate, "/auth/me").expect(401);
});
test("dashboard and list counts use the same availability and owner scope", async () => {
  const adminData = (await get(admin, "/dashboard").expect(200)).body.data;
  const available = (
    await get(admin, "/equipment?availability=AVAILABLE&limit=1").expect(200)
  ).body;
  expect(available.meta.total).toBe(adminData.equipmentCounts.AVAILABLE);
  const mine = (await get(member, "/dashboard").expect(200)).body.data;
  expect(mine.recentLoans.every((loan) => loan.borrower.id === member.id)).toBe(
    true,
  );
  expect(
    (await get(member, "/equipment?availability=RETIRED").expect(403)).body
      .error.code,
  ).toBe("FORBIDDEN");
  await change(admin, "post", "/equipment", {
    name: "Bad category",
    assetCode: "INVALID-TEST",
    categoryId: 4294967295,
  }).expect(400);
});

test("duplicate emails, categories, and asset codes report stable conflicts", async () => {
  const existing = (await get(admin, "/categories").expect(200)).body.data[0];
  const duplicateCategory = await change(admin, "post", "/categories", {
    name: existing.name.toUpperCase(),
  }).expect(409);
  expect(duplicateCategory.body.error.code).toBe("DUPLICATE_CATEGORY");
  const duplicateEmail = await change(admin, "post", "/users", {
    fullName: "Existing member",
    email: " MEMBER@GEARLOAN.TEST ",
    password: "IntegrationPasswordOne",
  }).expect(409);
  expect(duplicateEmail.body.error.code).toBe("DUPLICATE_EMAIL");
  const id = await addItem();
  const { assetCode } = (await get(admin, "/equipment/" + id).expect(200)).body
    .data;
  const duplicateCode = await change(admin, "post", "/equipment", {
    categoryId: category,
    name: "Duplicate code",
    assetCode,
  }).expect(409);
  expect(duplicateCode.body.error.code).toBe("DUPLICATE_ASSET_CODE");
});
