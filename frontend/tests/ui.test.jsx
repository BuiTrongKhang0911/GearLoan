// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { ApiError } from "../src/lib/api.js";
import { Button, ErrorNote, QueryState } from "../src/components/ui.jsx";
import { localValue, utcValue } from "../src/lib/display.js";
afterEach(cleanup);
test("shows error details only when present and defers a busy submit", () => {
  render(
    <>
      <ErrorNote
        error={
          new ApiError(401, { message: "Email or password is incorrect." })
        }
      />
      <Button type="submit" disabled>
        Sign in
      </Button>
    </>,
  );
  expect(screen.getByRole("alert").textContent).toBe(
    "Email or password is incorrect.",
  );
  expect(screen.getByRole("button", { name: "Sign in" }).disabled).toBe(true);
});
test("query output distinguishes loading and server errors", () => {
  const { rerender } = render(
    <QueryState query={{ isPending: true }}>{() => null}</QueryState>,
  );
  expect(screen.getByRole("status").getAttribute("aria-label")).toBe("Loading");
  let calls = 0;
  rerender(
    <QueryState
      query={{
        isError: true,
        error: new Error("Connection lost"),
        refetch: () => calls++,
      }}
    >
      {() => null}
    </QueryState>,
  );
  expect(screen.getByRole("alert").textContent).toContain("Connection lost");
  act(() => screen.getByRole("button", { name: "Retry" }).click());
  expect(calls).toBe(1);
});
test("converts a Vietnam return time explicitly to UTC", () => {
  expect(utcValue("2026-12-01T09:30")).toBe("2026-12-01T02:30:00.000Z");
  expect(localValue(new Date("2026-12-01T02:30:00.000Z"))).toBe(
    "2026-12-01T09:30",
  );
});
