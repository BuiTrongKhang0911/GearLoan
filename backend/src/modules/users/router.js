import { Router } from "express";
import bcrypt from "bcrypt";
import { z } from "zod";
import { Loan, User, lock, transact } from "../../models/index.js";
import {
  body,
  bool,
  email,
  fail,
  like,
  missing,
  pageKeys,
  parse,
  patch,
  password,
  queryId,
  send,
  text,
  userDto,
} from "../../common/http.js";
import { requires } from "../auth/router.js";
import { paged } from "../../common/query.js";
import { OPEN_STATUSES } from "../loans/rules.js";
import { openFor } from "../loans/service.js";
export const users = Router();
const fields = { fullName: text(100), email, password };
users.use(requires("ADMIN"));
users.get("/", async (req, res) => {
  const query = parse(
    body({ ...pageKeys, isActive: bool.optional() }),
    req.query,
  );
  const conditions = ["role='MEMBER'"];
  const filters = {};
  if (query.isActive !== undefined) {
    conditions.push("is_active=:active");
    filters.active = query.isActive;
  }
  if (query.q) {
    conditions.push(
      "(full_name LIKE :q ESCAPE '!' OR email LIKE :q ESCAPE '!')",
    );
    filters.q = like(query.q);
  }
  const result = await paged(
    "FROM users",
    "id,full_name AS fullName,email,role,is_active AS isActive",
    conditions,
    filters,
    "full_name ASC,id ASC",
    query,
    (row) => userDto({ ...row, isActive: Boolean(row.isActive) }),
  );
  res.json(result);
});
users.post("/", async (req, res) => {
  const { password, ...details } = parse(body(fields), req.body);
  const user = await User.create({
    ...details,
    passwordHash: await bcrypt.hash(password, 12),
    role: "MEMBER",
    isActive: true,
  });
  res.location("/api/v1/users/" + user.id);
  send(res, userDto(user), 201);
});
users.patch("/:id", async (req, res) => {
  const id = parse(queryId, req.params.id);
  const { password: nextPassword, ...details } = parse(
    patch({ ...fields, isActive: z.boolean() }),
    req.body,
  );
  if (nextPassword) details.passwordHash = await bcrypt.hash(nextPassword, 12);
  const result = await transact(async (transaction) => {
    const user = await User.findByPk(id, lock(transaction));
    if (!user || user.role !== "MEMBER") missing();
    if (
      details.isActive === false &&
      (await Loan.count({
        where: openFor("borrowerId", id, OPEN_STATUSES),
        transaction,
      }))
    ) {
      fail(
        409,
        "MEMBER_HAS_OPEN_LOANS",
        "Resolve the member's open loans before disabling the account.",
      );
    }
    return user.update(details, { transaction });
  });
  send(res, userDto(result));
});
