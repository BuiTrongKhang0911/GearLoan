import { Router } from "express";
import { Category } from "../../models/index.js";
import {
  body,
  missing,
  parse,
  queryId,
  send,
  text,
} from "../../common/http.js";
import { requires } from "../auth/router.js";
export const categories = Router();
const admin = requires("ADMIN");
const schema = body({ name: text(80) });
categories.get("/", async (req, res) =>
  send(
    res,
    await Category.findAll({
      order: [
        ["name", "ASC"],
        ["id", "ASC"],
      ],
    }),
  ),
);
categories.post("/", admin, async (req, res) => {
  const record = await Category.create(parse(schema, req.body));
  res.location("/api/v1/categories/" + record.id);
  send(res, record, 201);
});
categories.patch("/:id", admin, async (req, res) => {
  const fields = parse(schema, req.body);
  const record = await Category.findByPk(parse(queryId, req.params.id));
  if (!record) missing();
  send(res, await record.update(fields));
});
