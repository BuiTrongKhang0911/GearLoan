import {
  Category,
  Equipment,
  Loan,
  lock,
  transact,
} from "../../models/index.js";
import { fail, missing } from "../../common/http.js";
import { OPEN_STATUSES, ACTIVE_STATUSES } from "../loans/rules.js";
import { openFor } from "../loans/service.js";
import { findEquipment } from "./repository.js";
async function ensureCategory(id, transaction) {
  if (!(await Category.findByPk(id, { transaction })))
    fail(400, "VALIDATION_ERROR", "Select an existing category.");
}
export function addEquipment(fields, user) {
  return transact(async (transaction) => {
    await ensureCategory(fields.categoryId, transaction);
    const equipment = await Equipment.create(
      { ...fields, operationalStatus: "READY" },
      { transaction },
    );
    return findEquipment(equipment.id, user, transaction);
  });
}
export function updateEquipment(key, fields, user) {
  return transact(async (transaction) => {
    const equipment = await Equipment.findByPk(key, lock(transaction));
    if (!equipment) missing();
    if (fields.categoryId) await ensureCategory(fields.categoryId, transaction);
    const status = fields.operationalStatus;
    if (status && status !== equipment.operationalStatus) {
      if (equipment.operationalStatus === "RETIRED")
        fail(
          409,
          "INVALID_TRANSITION",
          "Retired equipment cannot be restored.",
        );
      const blocked = status === "RETIRED" ? OPEN_STATUSES : ACTIVE_STATUSES;
      if (
        status !== "READY" &&
        (await Loan.count({
          where: openFor("equipmentId", key, blocked),
          transaction,
        }))
      ) {
        fail(
          409,
          "ACTIVE_LOAN_EXISTS",
          "Resolve the equipment's open loans first.",
        );
      }
    }
    await equipment.update(fields, { transaction });
    return findEquipment(key, user, transaction);
  });
}
