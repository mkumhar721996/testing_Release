import { test, expect } from "@playwright/test";

const session = { user: { id: "u1", email: "ada@example.com", role: "employee" } };
const record = {
  id: "d1",
  key: "DEF-7",
  title: "Crash on save",
  status: "Closed",
  product: "Records",
  severity: "High",
  component: "Editor",
  reporter: "Priya Nair",
  owner: null,
  created: "2026-12-01T10:00:00Z",
  environment: null,
  viewer: "Dana Okafor",
  comments: [{ id: "c1", author: "Priya Nair", at: "2026-12-01T10:00:00Z", body: "Repro on build 412" }],
};

test.beforeEach(async ({ page }) => {
  await page.route("**/auth/session", (r) => r.fulfill({ status: 200, json: session }));
});

test("an empty comment is refused with a visible message", async ({ page }) => {
  await page.route("**/defects/d1", (r) => r.fulfill({ status: 200, json: record }));
  await page.goto("/defects/d1");
  await page.getByRole("button", { name: "Post comment" }).click();
  await expect(page.getByRole("alert")).toContainText("Comment is empty");
});

test("a comment on a Closed defect is listed with author and UTC time", async ({ page }) => {
  await page.route("**/defects/d1", (r) => r.fulfill({ status: 200, json: record }));
  await page.route("**/defects/d1/comments", (r) =>
    r.fulfill({
      status: 201,
      json: { id: "c2", author: "Dana Okafor", at: "2026-12-09T14:05:00Z", body: "Verified fixed" },
    }),
  );
  await page.goto("/defects/d1");
  await page.getByLabel("Add a comment").fill("Verified fixed");
  await page.getByRole("button", { name: "Post comment" }).click();
  const list = page.getByRole("list", { name: "Comments on this defect" });
  await expect(list).toContainText("Dana Okafor");
  await expect(list).toContainText("Verified fixed");
  await expect(list).toContainText("9 Dec 2026, 14:05 UTC");
});

test("a defect of a product the team does not own shows the no-access page", async ({ page }) => {
  await page.route("**/defects/d9", (r) => r.fulfill({ status: 404, json: { code: "defect_not_found" } }));
  await page.goto("/defects/d9");
  await expect(page.getByText("This defect is not available to your team")).toBeVisible();
  await expect(page.getByLabel("Add a comment")).toHaveCount(0);
});
