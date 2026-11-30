import { expect, test } from "vitest";
import {
  ACTIONS,
  availability,
  dueIsValid,
  loanCode,
  maxLoanTime,
  overdue,
} from "../../src/modules/loans/rules.js";
test("allows only the defined loan transitions", () => {
  expect(ACTIONS.APPROVE).toEqual({ from: ["PENDING"], to: "APPROVED" });
  expect(ACTIONS.CANCEL.from).toEqual(["PENDING", "APPROVED"]);
  expect(ACTIONS.CHECK_OUT.from).toEqual(["APPROVED"]);
  expect(ACTIONS.RETURN_DAMAGED).toEqual({
    from: ["BORROWED"],
    to: "RETURNED",
    note: true,
  });
  expect(ACTIONS.REJECT.note).toBe(true);
});
test.each([
  ["READY", "PENDING", "AVAILABLE"],
  ["READY", "APPROVED", "RESERVED"],
  ["READY", "BORROWED", "BORROWED"],
  ["MAINTENANCE", "BORROWED", "MAINTENANCE"],
  ["RETIRED", undefined, "RETIRED"],
])("computes availability of %s + %s", (operational, status, expected) =>
  expect(availability(operational, status)).toBe(expected),
);
test("checks strict due and overdue boundaries", () => {
  const now = new Date("2026-11-30T10:00:00Z");
  expect(dueIsValid(now, now)).toBe(false);
  expect(dueIsValid(new Date(+now + maxLoanTime), now)).toBe(true);
  expect(dueIsValid(new Date(+now + maxLoanTime + 1), now)).toBe(false);
  expect(overdue("BORROWED", now, now)).toBe(false);
  expect(overdue("BORROWED", new Date(+now - 1), now)).toBe(true);
  expect(overdue("APPROVED", new Date(+now - 1), now)).toBe(false);
  expect(loanCode(1234567)).toBe("GL-1234567");
});
