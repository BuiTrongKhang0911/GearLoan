import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
async function login(page, role) {
  await page.goto("/");
  await page.getByLabel("Email address").fill(role + "@gearloan.test");
  await page
    .getByLabel("Password", { exact: true })
    .fill(process.env.DEMO_PASSWORD);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(
    page.getByRole("heading", {
      level: 1,
      name: role === "admin" ? "Equipment overview" : /Welcome/,
    }),
  ).toBeVisible();
}
async function addEquipment(admin) {
  const code = "QA-" + randomUUID().slice(0, 8).toUpperCase();
  const name = "Camera stand " + code;
  await admin.goto("/equipment");
  await admin.getByRole("button", { name: "Add equipment" }).click();
  const dialog = admin.getByRole("dialog", { name: "Add equipment" });
  await dialog.getByLabel("Name", { exact: true }).fill(name);
  await dialog.getByLabel("Asset code").fill(code);
  const category = dialog.getByLabel("Category", { exact: true });
  await expect
    .poll(() => category.locator("option").count())
    .toBeGreaterThan(1);
  await category.selectOption({ index: 1 });
  await dialog.getByRole("button", { name: "Save equipment" }).click();
  await expect(dialog).toBeHidden();
  return { name, code };
}
async function createRequest(page, { name, code }) {
  await page.goto("/equipment");
  await page.getByLabel("Search equipment").fill(code);
  const item = page.getByRole("article").filter({ hasText: code });
  await expect(item.getByRole("heading", { name, exact: true })).toBeVisible();
  await item.getByRole("link", { name: "Request", exact: true }).click();
  const review = page.getByRole("button", { name: "Review request" });
  await expect(review).toBeDisabled();
  await page.getByLabel("Purpose").fill("Record the club workshop.");
  await review.click();
  await page
    .getByRole("dialog", { name: "Review request" })
    .getByRole("button", { name: "Submit request" })
    .click();
  await expect(
    page.getByRole("heading", { name: /GL-/, level: 1 }),
  ).toBeVisible();
  await expect(
    page.getByText("Request submitted", { exact: true }),
  ).toBeVisible();
  return page.url();
}
async function action(page, name, fields) {
  await page.getByRole("button", { name, exact: true }).click();
  const dialog = page.getByRole("dialog", { name });
  if (fields) await fields(dialog);
  await dialog.getByRole("button", { name, exact: true }).click();
  await expect(dialog).toBeHidden();
}
test("member request, admin checkout and damaged return, then maintenance reset", async ({
  browser,
  page: member,
}) => {
  const adminSession = await browser.newContext();
  try {
    const admin = await adminSession.newPage();
    await login(admin, "admin");
    const gear = await addEquipment(admin);
    await login(member, "member");
    const loan = await createRequest(member, gear);
    await admin.goto(loan);
    await action(admin, "Approve");
    await action(admin, "Check out");
    await action(admin, "Record return", async (dialog) => {
      await dialog.getByLabel("Condition").selectOption("DAMAGED");
      await dialog
        .getByLabel("Note (required)")
        .fill("Loose connector on inspection.");
    });
    await member.reload();
    await expect(
      member.getByText("Returned damaged", { exact: true }),
    ).toBeVisible();
    await expect(
      member.getByText("Loose connector on inspection.", { exact: true }),
    ).toBeVisible();

    await admin.goto("/equipment?availability=MAINTENANCE&q=" + gear.code);
    const edit = admin.getByRole("button", { name: "Edit " + gear.name });
    await edit.click();
    const dialog = admin.getByRole("dialog", { name: "Edit equipment" });
    await dialog.getByLabel("Operational status").selectOption("READY");
    await dialog.getByRole("button", { name: "Save equipment" }).click();
    await expect(dialog).toBeHidden();
    await expect(edit).toHaveCount(0);
    await admin.goto("/equipment?availability=AVAILABLE&q=" + gear.code);
    await expect(edit).toBeVisible();
  } finally {
    await adminSession.close();
  }
});
test("mobile navigation, browser refresh, cancellation, rejection, and role gate", async ({
  browser,
  page: member,
}) => {
  await member.setViewportSize({ width: 390, height: 844 });
  const adminSession = await browser.newContext();
  try {
    const admin = await adminSession.newPage();
    await login(admin, "admin");
    const gear = await addEquipment(admin);
    await login(member, "member");
    const menu = member.getByRole("button", { name: "Open navigation" });
    await menu.press("Enter");
    const drawer = member.getByRole("dialog", { name: "Navigation menu" });
    await expect(drawer).toBeVisible();
    await member.keyboard.press("Escape");
    await expect(drawer).toBeHidden();
    await expect(menu).toBeFocused();
    await menu.click();
    await member
      .getByRole("navigation", { name: "Main navigation" })
      .getByRole("link", { name: "My loans" })
      .click();
    await expect(member.locator(".mobile-loans")).toBeVisible();
    expect(
      await member.evaluate(
        () =>
          globalThis.document.documentElement.scrollWidth <=
          globalThis.innerWidth,
      ),
    ).toBe(true);
    await member.goto("/admin/users");
    await expect(
      member.getByRole("heading", { name: "Access denied" }),
    ).toBeVisible();
    await createRequest(member, gear);
    await action(member, "Cancel request");
    await expect(
      member.getByText("Cancelled", { exact: true }).first(),
    ).toBeVisible();
    const loan = await createRequest(member, gear);
    await admin.goto(loan);
    await action(admin, "Reject", async (dialog) =>
      dialog
        .getByLabel("Note (required)")
        .fill("Request requires a revised plan."),
    );
    await member.reload();
    await expect(
      member.getByText("Request requires a revised plan.", { exact: true }),
    ).toBeVisible();
  } finally {
    await adminSession.close();
  }
});

test("admin creates a category and disables a newly issued member account", async ({
  page: admin,
}) => {
  const suffix = randomUUID().slice(0, 8);
  const categoryName = "Studio " + suffix;
  await login(admin, "admin");
  await admin.goto("/admin/categories");
  await admin.getByRole("button", { name: "Add category" }).first().click();
  const category = admin.getByRole("dialog", { name: "Add category" });
  await category.getByLabel("Category name").fill(categoryName);
  await category.getByRole("button", { name: "Save category" }).click();
  await expect(
    admin.getByRole("cell", { name: categoryName, exact: true }),
  ).toBeVisible();
  await admin.getByRole("button", { name: "Edit " + categoryName }).click();
  const editCategory = admin.getByRole("dialog", { name: "Edit category" });
  await editCategory
    .getByLabel("Category name")
    .fill(categoryName + " updated");
  await editCategory.getByRole("button", { name: "Save category" }).click();
  await expect(
    admin.getByRole("cell", { name: categoryName + " updated", exact: true }),
  ).toBeVisible();

  const email = "qa-" + suffix + "@gearloan.test";
  const name = "QA Member " + suffix;
  await admin.goto("/admin/users");
  await admin.getByRole("button", { name: "Add member" }).click();
  const member = admin.getByRole("dialog", { name: "Add member" });
  await member.getByLabel("Full name").fill(name);
  await member.getByLabel("Email address").fill(email);
  await member.getByLabel("Initial password").fill("BrowserTestPasswordOne");
  await member.getByRole("button", { name: "Save member" }).click();
  await expect(member).toBeHidden();
  await admin.getByLabel("Search members").fill(email);
  await admin.getByRole("button", { name: "Edit " + name }).click();
  const account = admin.getByRole("dialog", { name: "Edit member" });
  await account.getByLabel("Account status").selectOption("false");
  await account.getByRole("button", { name: "Save member" }).click();
  await expect(admin.getByRole("row").filter({ hasText: email })).toContainText(
    "Disabled",
  );
});
