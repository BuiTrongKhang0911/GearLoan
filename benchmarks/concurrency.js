import assert from "node:assert/strict";
import supertest from "supertest";
import { app, login, save, close } from "./common.js";
import {
  Equipment,
  Loan,
  LoanEvent,
  User,
} from "../backend/src/models/index.js";
const results = [];
try {
  const admin = await login("admin"),
    member = await login("member");
  const { passwordHash } = await User.findByPk(2);
  const borrowers = await User.bulkCreate(
    Array.from({ length: 100 }, (_, i) => ({
      fullName: "Race " + i,
      email: "race" + i + "@gearloan.test",
      passwordHash,
      role: "MEMBER",
    })),
  );
  for (const n of [10, 50, 100])
    for (let round = 1; round <= 3; round++) {
      const { id: equipmentId } = await Equipment.create({
        categoryId: 1,
        name: "Race",
        assetCode: "RACE-" + n + "-" + round,
      });
      const fields = {
        equipmentId,
        dueAt: new Date(Date.now() + 86400000),
        purpose: "Race test",
      };
      let winner, ids;
      const history = [];
      for (const [action, status, code] of [
        ["REQUEST", "PENDING", "DUPLICATE_PENDING_REQUEST"],
        ["APPROVE", "APPROVED", "EQUIPMENT_UNAVAILABLE"],
        ["CHECK_OUT", "BORROWED", "INVALID_TRANSITION"],
        ["RETURN_GOOD", "RETURNED", "INVALID_TRANSITION"],
      ]) {
        const request = action === "REQUEST";
        const client = request ? member : admin;
        const start = performance.now();
        const responses = await Promise.all(
          Array.from({ length: n }, (_, i) =>
            supertest(app)
              .post(
                "/api/v1/loans" +
                  (request
                    ? ""
                    : "/" +
                      (action === "APPROVE" ? ids[i] : winner) +
                      "/actions"),
              )
              .set("Cookie", client.cookie)
              .set("X-CSRF-Token", client.csrf)
              .set("X-Forwarded-For", "10." + round + "." + n + "." + (i + 1))
              .send(request ? fields : { action }),
          ),
        );
        const elapsedMs = Math.round(performance.now() - start);
        const successes = responses.filter(
          (r) => r.status === (request ? 201 : 200),
        );
        const conflicts = responses.filter(
          (r) => r.status === 409 && r.body.error.code === code,
        );
        assert.equal(successes.length, 1);
        assert.equal(conflicts.length, n - 1);
        winner = successes[0].body.data.id;
        const loans = await Loan.findAll({ where: { equipmentId } });
        assert.equal(loans.length, request ? 1 : n);
        assert(loans.some((l) => l.id === winner));
        for (const loan of loans)
          assert.equal(loan.status, loan.id === winner ? status : "PENDING");
        if (!request) history.push(action);
        const events = await LoanEvent.findAll({
          where: { loanId: loans.map((l) => l.id) },
          order: [["id", "ASC"]],
        });
        assert.deepEqual(
          events.map((e) => [e.loanId, e.action]),
          history.map((a) => [winner, a]),
        );
        results.push({
          n,
          round,
          action,
          elapsedMs,
          successes: successes.length,
          conflicts: conflicts.length,
          events: events.length,
        });
        if (request) {
          const extra = await Loan.bulkCreate(
            borrowers.slice(0, n - 1).map((b) => ({
              ...fields,
              borrowerId: b.id,
              createdAt: new Date(),
              status: "PENDING",
            })),
          );
          ids = [winner, ...extra.map((l) => l.id)];
        }
      }
      console.log(n, round);
      await LoanEvent.destroy({ where: { loanId: ids } });
      await Loan.destroy({ where: { equipmentId } });
      await Equipment.destroy({ where: { id: equipmentId } });
    }
  await User.destroy({ where: { id: borrowers.map((b) => b.id) } });
  save("concurrency", results);
} finally {
  await close();
}
