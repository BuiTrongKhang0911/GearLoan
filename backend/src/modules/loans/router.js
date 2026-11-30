import { Router } from "express";
import { z } from "zod";
import {
  body,
  bool,
  forbidden,
  id,
  pageKeys,
  parse,
  queryId,
  send,
  text,
} from "../../common/http.js";
import { requires } from "../auth/router.js";
import { listLoans } from "./repository.js";
import { ACTIONS, STATUSES } from "./rules.js";
import { applyLoanAction, detail, events, requestLoan } from "./service.js";

export const loans = Router();
const query = body({
  ...pageKeys,
  status: z.enum(STATUSES).optional(),
  overdue: bool.optional(),
  equipmentId: queryId.optional(),
  borrowerId: queryId.optional(),
  sort: z
    .enum(["-createdAt", "createdAt", "dueAt", "-dueAt"])
    .default("-createdAt"),
});
export const requestSchema = body({
  equipmentId: id,
  purpose: text(300),
  dueAt: z.iso.datetime({ offset: true }),
});
const actionSchema = body({
  action: z.enum(Object.keys(ACTIONS)),
  note: text(500).optional(),
}).refine((fields) => !ACTIONS[fields.action].note || fields.note, {
  path: ["note"],
  message: "A note is required for this action.",
});
const key = (req) => parse(queryId, req.params.id);
loans.get("/", async (req, res) => {
  const filters = parse(query, req.query);
  if (req.user.role === "MEMBER" && filters.borrowerId !== undefined)
    forbidden();
  res.json(await listLoans(filters, req.user, new Date()));
});
loans.post("/", requires("MEMBER"), async (req, res) => {
  const loan = await requestLoan(parse(requestSchema, req.body), req.user);
  res.location("/api/v1/loans/" + loan.id);
  send(res, loan, 201);
});
loans.get("/:id", async (req, res) =>
  send(res, await detail(key(req), req.user)),
);
loans.post("/:id/actions", async (req, res) =>
  send(
    res,
    await applyLoanAction(key(req), req.user, parse(actionSchema, req.body)),
  ),
);
loans.get("/:id/events", async (req, res) =>
  send(res, await events(key(req), req.user)),
);
