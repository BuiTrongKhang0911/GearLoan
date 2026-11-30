import { paged, select } from "../../common/query.js";
import { Loan, LoanEvent } from "../../models/index.js";
import { iso, like } from "../../common/http.js";
import { loanCode, overdue } from "./rules.js";

const from = `FROM loans l JOIN equipment e ON e.id=l.equipment_id JOIN users u ON u.id=l.borrower_id`;
const columns = `l.id,l.status,l.purpose,l.due_at AS dueAt,l.created_at AS createdAt,
  e.id AS equipmentId,e.name AS equipmentName,e.asset_code AS assetCode,u.id AS borrowerId,u.full_name AS borrowerName,
  (SELECT MAX(ev.created_at) FROM loan_events ev WHERE ev.loan_id=l.id AND ev.action='CHECK_OUT') AS checkedOutAt,
  (SELECT MAX(ev.created_at) FROM loan_events ev WHERE ev.loan_id=l.id AND ev.action IN ('RETURN_GOOD','RETURN_DAMAGED')) AS returnedAt,
  (SELECT IF(ev.action='RETURN_GOOD','GOOD','DAMAGED') FROM loan_events ev WHERE ev.loan_id=l.id
    AND ev.action IN ('RETURN_GOOD','RETURN_DAMAGED') ORDER BY ev.id DESC LIMIT 1) AS returnCondition`;
const sort = {
  "-createdAt": "l.created_at DESC, l.id DESC",
  createdAt: "l.created_at ASC, l.id ASC",
  dueAt: "l.due_at ASC, l.id ASC",
  "-dueAt": "l.due_at DESC, l.id DESC",
};
export const loanDto = (row, now) => ({
  id: row.id,
  code: loanCode(row.id),
  status: row.status,
  purpose: row.purpose,
  dueAt: iso(row.dueAt),
  createdAt: iso(row.createdAt),
  equipment: {
    id: row.equipmentId,
    assetCode: row.assetCode,
    name: row.equipmentName,
  },
  borrower: { id: row.borrowerId, fullName: row.borrowerName },
  checkedOutAt: row.checkedOutAt ? iso(row.checkedOutAt) : null,
  returnedAt: row.returnedAt ? iso(row.returnedAt) : null,
  returnCondition: row.returnCondition,
  isOverdue: overdue(row.status, new Date(iso(row.dueAt)), now),
});
export function listLoans(query, user, now) {
  const conditions = [];
  const values = {};
  const borrowerId = user.role === "MEMBER" ? user.id : query.borrowerId;
  for (const [field, value] of Object.entries({
    borrower_id: borrowerId,
    equipment_id: query.equipmentId,
    status: query.status,
  })) {
    if (value !== undefined) {
      conditions.push("l." + field + " = :" + field);
      values[field] = value;
    }
  }
  if (query.overdue !== undefined) {
    conditions.push(
      (query.overdue ? "" : "NOT ") +
        "(l.status='BORROWED' AND l.due_at < :now)",
    );
    values.now = now;
  }
  if (query.q) {
    const matches = [
      "e.asset_code",
      "e.name",
      ...(user.role === "ADMIN" ? ["u.full_name"] : []),
    ].map((col) => col + " LIKE :q ESCAPE '!'");
    const code = /^GL-(\d+)$/i.exec(query.q);
    if (code && +code[1] <= 4294967295) {
      matches.push("l.id=:code");
      values.code = +code[1];
    }
    conditions.push("(" + matches.join(" OR ") + ")");
    values.q = like(query.q);
  }
  return paged(
    from,
    columns,
    conditions,
    values,
    sort[query.sort],
    query,
    (row) => loanDto(row, now),
  );
}
export async function findLoan(id, user, now, transaction) {
  const [row] = await select(
    "SELECT " +
      columns +
      " " +
      from +
      " WHERE l.id=:id" +
      (user.role === "MEMBER" ? " AND l.borrower_id=:userId" : ""),
    { id, userId: user.id },
    transaction,
  );
  return row && loanDto(row, now);
}
export function recentLoans(
  where,
  bindings,
  now,
  order = sort["-createdAt"],
  transaction,
) {
  return select(
    "SELECT " +
      columns +
      " " +
      from +
      where +
      " ORDER BY " +
      order +
      " LIMIT 5",
    bindings,
    transaction,
  ).then((rows) => rows.map((row) => loanDto(row, now)));
}
export const reference = (id) =>
  Loan.findByPk(id, { attributes: ["id", "equipmentId", "borrowerId"] });
export const loanEvents = (loanId) =>
  LoanEvent.findAll({
    where: { loanId },
    include: { association: "actor", attributes: ["id", "fullName"] },
    order: [
      ["createdAt", "ASC"],
      ["id", "ASC"],
    ],
  });
