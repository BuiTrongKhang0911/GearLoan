import { Router } from "express";
import { db } from "../../models/index.js";
import { send } from "../../common/http.js";
import { availabilitySql, equipmentFrom } from "../equipment/repository.js";
import { recentLoans } from "../loans/repository.js";
import { select } from "../../common/query.js";
import { AVAILABILITIES, STATUSES } from "../loans/rules.js";
export const dashboard = Router();
function counts(keys, rows) {
  return Object.assign(
    Object.fromEntries(keys.map((k) => [k, 0])),
    Object.fromEntries(rows.map((row) => [row.key, Number(row.count)])),
  );
}
dashboard.get("/", async (req, res) => {
  const now = new Date();
  const member = req.user.role === "MEMBER";
  const scope = member ? " WHERE l.borrower_id=:owner" : "";
  const and = member ? " AND " : " WHERE ";
  const bindings = {
    owner: req.user.id,
    now,
    soon: new Date(+now + 48 * 60 * 60 * 1000),
  };
  const result = await db.transaction(
    { readOnly: true, isolationLevel: "REPEATABLE READ" },
    async (transaction) => {
      const query = (sql) => select(sql, bindings, transaction);
      const loanCounts = counts(
        STATUSES,
        await query(
          "SELECT l.status AS \x60key\x60, COUNT(*) AS count FROM loans l" +
            scope +
            " GROUP BY l.status",
        ),
      );
      const [{ count }] = await query(
        "SELECT COUNT(*) AS count FROM loans l" +
          scope +
          and +
          "l.status='BORROWED' AND l.due_at < :now",
      );
      const common = {
        loanCounts,
        overdueCount: Number(count),
        recentLoans: await recentLoans(
          scope,
          bindings,
          now,
          undefined,
          transaction,
        ),
      };
      if (member)
        return {
          ...common,
          dueSoon: await recentLoans(
            scope +
              and +
              "l.status='BORROWED' AND l.due_at BETWEEN :now AND :soon",
            bindings,
            now,
            "l.due_at ASC,l.id ASC",
            transaction,
          ),
        };
      const equipmentCounts = counts(
        AVAILABILITIES,
        await query(
          "SELECT " +
            availabilitySql +
            " AS \x60key\x60, COUNT(*) AS count " +
            equipmentFrom +
            " GROUP BY \x60key\x60",
        ),
      );
      const activeByCategory =
        await query(`SELECT c.id AS categoryId,c.name,COUNT(l.id) AS count
      FROM categories c LEFT JOIN equipment e ON e.category_id=c.id
      LEFT JOIN loans l ON l.active_equipment_id=e.id AND l.status='BORROWED'
      GROUP BY c.id,c.name ORDER BY count DESC,c.name ASC`);
      return {
        ...common,
        equipmentCounts,
        activeByCategory: activeByCategory.map((row) => ({
          ...row,
          count: Number(row.count),
        })),
      };
    },
  );
  send(res, result);
});
