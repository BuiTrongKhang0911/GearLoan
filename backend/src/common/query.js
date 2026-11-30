import { QueryTypes } from "sequelize";
import { db } from "../models/index.js";
import { pageResult } from "./http.js";

export async function select(sql, replacements = {}, transaction) {
  return db.query(sql, { type: QueryTypes.SELECT, replacements, transaction });
}
export async function paged(
  from,
  columns,
  conditions,
  bindings,
  order,
  query,
  map,
) {
  const where = conditions.length ? " WHERE " + conditions.join(" AND ") : "";
  return db.transaction(
    { readOnly: true, isolationLevel: "REPEATABLE READ" },
    async (transaction) => {
      const [{ total }] = await select(
        "SELECT COUNT(*) AS total " + from + where,
        bindings,
        transaction,
      );
      const rows = await select(
        "SELECT " +
          columns +
          " " +
          from +
          where +
          " ORDER BY " +
          order +
          " LIMIT :limit OFFSET :offset",
        {
          ...bindings,
          limit: query.limit,
          offset: (query.page - 1) * query.limit,
        },
        transaction,
      );
      return pageResult(rows.map(map), query, Number(total));
    },
  );
}
