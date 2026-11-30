export const STATUSES = [
  "PENDING",
  "APPROVED",
  "BORROWED",
  "RETURNED",
  "REJECTED",
  "CANCELLED",
];
export const OPERATIONAL = ["READY", "MAINTENANCE", "RETIRED"];
export const AVAILABILITIES = [
  "AVAILABLE",
  "RESERVED",
  "BORROWED",
  "MAINTENANCE",
  "RETIRED",
];
export const OPEN_STATUSES = ["PENDING", "APPROVED", "BORROWED"];
export const ACTIVE_STATUSES = ["APPROVED", "BORROWED"];
export const ACTIONS = {
  APPROVE: { from: ["PENDING"], to: "APPROVED" },
  REJECT: { from: ["PENDING"], to: "REJECTED", note: true },
  CANCEL: { from: ["PENDING", "APPROVED"], to: "CANCELLED" },
  CHECK_OUT: { from: ["APPROVED"], to: "BORROWED" },
  RETURN_GOOD: { from: ["BORROWED"], to: "RETURNED" },
  RETURN_DAMAGED: { from: ["BORROWED"], to: "RETURNED", note: true },
};
export const maxLoanTime = 14 * 24 * 60 * 60 * 1000;
export const dueIsValid = (due, now) =>
  +due > +now && +due <= +now + maxLoanTime;
export const overdue = (status, due, now) =>
  status === "BORROWED" && +due < +now;
export const loanCode = (id) => "GL-" + String(id).padStart(6, "0");
export function availability(operational, status) {
  if (operational !== "READY") return operational;
  if (status === "APPROVED") return "RESERVED";
  return status === "BORROWED" ? "BORROWED" : "AVAILABLE";
}
