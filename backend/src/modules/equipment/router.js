import { Router } from "express";
import { z } from "zod";
import {
  body,
  forbidden,
  id,
  pageKeys,
  parse,
  patch,
  queryId,
  send,
  text,
} from "../../common/http.js";
import { requires } from "../auth/router.js";
import { OPERATIONAL, AVAILABILITIES } from "../loans/rules.js";
import { findEquipment, listEquipment } from "./repository.js";
import { addEquipment, updateEquipment } from "./service.js";
export const equipment = Router();
const admin = requires("ADMIN");
const query = body({
  ...pageKeys,
  categoryId: queryId.optional(),
  availability: z.enum(AVAILABILITIES).optional(),
  sort: z.enum(["name", "-name", "assetCode", "-assetCode"]).default("name"),
});
const fields = { name: text(120), categoryId: id };
const create = body({
  ...fields,
  assetCode: text(40)
    .toUpperCase()
    .pipe(z.string().regex(/^[A-Z0-9-]+$/)),
});
const edit = patch({ ...fields, operationalStatus: z.enum(OPERATIONAL) });
equipment.get("/", async (req, res) => {
  const filters = parse(query, req.query);
  if (req.user.role === "MEMBER" && filters.availability === "RETIRED")
    forbidden();
  res.json(await listEquipment(filters, req.user));
});
equipment.get("/:id", async (req, res) =>
  send(res, await findEquipment(parse(queryId, req.params.id), req.user)),
);
equipment.post("/", admin, async (req, res) => {
  const item = await addEquipment(parse(create, req.body), req.user);
  res.location("/api/v1/equipment/" + item.id);
  send(res, item, 201);
});
equipment.patch("/:id", admin, async (req, res) =>
  send(
    res,
    await updateEquipment(
      parse(queryId, req.params.id),
      parse(edit, req.body),
      req.user,
    ),
  ),
);
