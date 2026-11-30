import { Op } from "sequelize";
import {
  Equipment,
  Loan,
  LoanEvent,
  User,
  lock,
  transact,
} from "../../models/index.js";
import { fail, forbidden, missing } from "../../common/http.js";
import { ACTIONS, ACTIVE_STATUSES, dueIsValid } from "./rules.js";
import { findLoan, loanEvents, reference } from "./repository.js";

export async function detail(id, user, now = new Date(), transaction) {
  const dto = await findLoan(id, user, now, transaction);
  if (!dto) missing();
  return dto;
}
function assertAvailable(equipment) {
  if (equipment.operationalStatus !== "READY")
    fail(409, "EQUIPMENT_UNAVAILABLE", "This equipment is unavailable.");
}
async function ensureFree(equipmentId, transaction) {
  if (
    await Loan.count({
      where: { equipmentId, status: ACTIVE_STATUSES },
      transaction,
    })
  )
    fail(
      409,
      "EQUIPMENT_UNAVAILABLE",
      "This equipment is already reserved or borrowed.",
    );
}
function assertActive(user) {
  if (!user?.isActive)
    fail(409, "MEMBER_HAS_OPEN_LOANS", "This member is inactive.");
}
function requireOpenWindow(dueAt, now) {
  if (+dueAt <= +now)
    fail(409, "DUE_DATE_EXPIRED", "The requested return time has passed.");
}
export function requestLoan(fields, user) {
  return transact(async (transaction) => {
    const account = await User.findByPk(user.id, lock(transaction));
    assertActive(account);
    const equipment = await Equipment.findByPk(
      fields.equipmentId,
      lock(transaction),
    );
    if (!equipment) missing();
    assertAvailable(equipment);
    await ensureFree(equipment.id, transaction);
    if (
      await Loan.count({
        where: {
          equipmentId: equipment.id,
          borrowerId: user.id,
          status: "PENDING",
        },
        transaction,
      })
    )
      fail(
        409,
        "DUPLICATE_PENDING_REQUEST",
        "You already have a pending request for this item.",
      );
    const now = new Date();
    const dueAt = new Date(fields.dueAt);
    if (!dueIsValid(dueAt, now))
      fail(
        400,
        "VALIDATION_ERROR",
        "Choose a return time within the next 14 days.",
      );
    const loan = await Loan.create(
      {
        ...fields,
        dueAt,
        borrowerId: user.id,
        status: "PENDING",
        createdAt: now,
      },
      { transaction },
    );
    return detail(loan.id, user, now, transaction);
  });
}
export async function applyLoanAction(id, user, { action, note }) {
  const ref = await reference(id);
  if (!ref || (user.role === "MEMBER" && ref.borrowerId !== user.id)) missing();
  if (user.role === "MEMBER" && action !== "CANCEL") forbidden();
  const rule = ACTIONS[action];
  return transact(async (transaction) => {
    const borrower = await User.findByPk(ref.borrowerId, lock(transaction));
    const equipment = await Equipment.findByPk(
      ref.equipmentId,
      lock(transaction),
    );
    const loan = await Loan.findByPk(id, lock(transaction));
    if (
      !loan ||
      ref.borrowerId !== loan.borrowerId ||
      ref.equipmentId !== loan.equipmentId
    )
      missing();
    if (!rule.from.includes(loan.status))
      fail(
        409,
        "INVALID_TRANSITION",
        "This action is unavailable for the current status.",
      );
    const now = new Date();
    if (action === "APPROVE" || action === "CHECK_OUT") {
      assertActive(borrower);
      assertAvailable(equipment);
      requireOpenWindow(loan.dueAt, now);
      if (action === "APPROVE") await ensureFree(equipment.id, transaction);
    }
    await loan.update({ status: rule.to }, { transaction });
    if (action === "RETURN_DAMAGED")
      await equipment.update(
        { operationalStatus: "MAINTENANCE" },
        { transaction },
      );
    await LoanEvent.create(
      {
        loanId: id,
        actorId: user.id,
        action,
        note: note ?? null,
        createdAt: now,
      },
      { transaction },
    );
    return detail(id, user, now, transaction);
  });
}
export async function events(id, user) {
  const loan = await detail(id, user);
  const actions = await loanEvents(id);
  return [
    {
      id: "requested-" + id,
      action: "REQUESTED",
      actor: loan.borrower,
      note: null,
      createdAt: loan.createdAt,
    },
    ...actions.map((event) => ({
      id: "event-" + event.id,
      action: event.action,
      actor: { id: event.actor.id, fullName: event.actor.fullName },
      note: event.note,
      createdAt: event.createdAt,
    })),
  ];
}
export const openFor = (key, id, status) => ({
  [key]: id,
  status: { [Op.in]: status },
});
