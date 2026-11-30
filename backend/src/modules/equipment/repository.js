import { like, missing } from "../../common/http.js";
import { paged, select } from "../../common/query.js";
export const equipmentFrom = `FROM equipment e JOIN categories c ON c.id=e.category_id
  LEFT JOIN loans active ON active.active_equipment_id=e.id`;
export const availabilitySql = `CASE WHEN e.operational_status<>'READY' THEN e.operational_status
  WHEN active.status='APPROVED' THEN 'RESERVED' WHEN active.status='BORROWED' THEN 'BORROWED' ELSE 'AVAILABLE' END`;
const columns = `e.id,e.asset_code AS assetCode,e.name,e.operational_status AS operationalStatus,
  c.id AS categoryId,c.name AS categoryName,${availabilitySql} AS availability`;
const order = {
  name: "e.name ASC, e.id ASC",
  "-name": "e.name DESC, e.id DESC",
  assetCode: "e.asset_code ASC, e.id ASC",
  "-assetCode": "e.asset_code DESC, e.id DESC",
};
const map = ({
  id,
  assetCode,
  name,
  operationalStatus,
  availability,
  categoryId,
  categoryName,
}) => ({
  id,
  assetCode,
  name,
  operationalStatus,
  availability,
  category: { id: categoryId, name: categoryName },
});
export function listEquipment(query, user) {
  const conditions = [];
  const values = {};
  if (user.role === "MEMBER")
    conditions.push("e.operational_status<>'RETIRED'");
  if (query.categoryId) {
    conditions.push("e.category_id=:categoryId");
    values.categoryId = query.categoryId;
  }
  if (query.availability) {
    conditions.push("(" + availabilitySql + ") = :availability");
    values.availability = query.availability;
  }
  if (query.q) {
    conditions.push(
      "(e.name LIKE :q ESCAPE '!' OR e.asset_code LIKE :q ESCAPE '!')",
    );
    values.q = like(query.q);
  }
  return paged(
    equipmentFrom,
    columns,
    conditions,
    values,
    order[query.sort],
    query,
    map,
  );
}
export async function findEquipment(id, user, transaction) {
  const [row] = await select(
    "SELECT " +
      columns +
      " " +
      equipmentFrom +
      " WHERE e.id=:id" +
      (user.role === "MEMBER" ? " AND e.operational_status<>'RETIRED'" : ""),
    { id },
    transaction,
  );
  if (!row) missing();
  return map(row);
}
