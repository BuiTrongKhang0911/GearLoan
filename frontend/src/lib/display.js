export const statuses = [
  "PENDING",
  "APPROVED",
  "BORROWED",
  "RETURNED",
  "REJECTED",
  "CANCELLED",
];
export const availabilities = [
  "AVAILABLE",
  "RESERVED",
  "BORROWED",
  "MAINTENANCE",
  "RETIRED",
];
export const label = (value) =>
  value
    .toLowerCase()
    .split("_")
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join(" ");
const displayDate = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Ho_Chi_Minh",
});
export const date = (value) =>
  value ? displayDate.format(new Date(value)) : "—";
const local = new Intl.DateTimeFormat("sv-SE", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Ho_Chi_Minh",
});
export const localValue = (instant) => local.format(instant).replace(" ", "T");
export const utcValue = (value) => new Date(value + "+07:00").toISOString();
export const initial = (name) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join("");
export const expiredReservation = (loan, now = Date.now()) =>
  loan.status === "APPROVED" && +new Date(loan.dueAt) <= now;
