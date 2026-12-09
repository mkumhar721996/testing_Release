import { test, expect } from "@playwright/test";

const record = {
  id: "d1",
  key: "DEF-1042",
  title: "Crash on save",
  status: "In Progress",
  product: "Records",
  severity: "High",
  component: "Editor",
  reporter: "Priya Nair",
  owner: null,
  created: "2026-12-01T10:00:00Z",
  environment: null,
  comments: [
    { id: "c1", author: "Priya Nair", at: "2026-12-01T10:00:00Z", body: "First one" },
    { id: "c2", author: "Sam Lee", at: "2026-12-02T11:30:00Z", body: "Second one" },
  ],
};

test.beforeEach(async ({ page }) => {
  await page.route("**/auth/session", (r) =>
    r.fulfill({ status: 200, json: { user: { id: "u1", email: "ana@example.com", role: "employee" } } }),
  );
});

test("a team member reads, posts and is refused an empty comment", async ({ page }) => {
  await page.route("**/defects/d1", (r) => r.fulfill({ status: 200, json: record }));
  await page.route("**/defects/d1/comments", (r) =>
    r.fulfill({
      status: 201,
      json: { id: "c3", author: "Dana Okafor", at: "2026-12-09T14:05:00Z", body: "Repro on build 412" },
    }),
  );

  await page.goto("/defects/d1");
  await expect(page.getByRole("heading", { name: /Comments/ })).toBeVisible();
  await expect(page.getByText("Sam Lee")).toBeVisible();
  await expect(page.getByText("2 Dec 2026, 11:30 UTC")).toBeVisible();

  await page.getByRole("button", { name: "Post comment" }).click();
  await expect(page.getByText("Comment is empty. Write something before posting.")).toBeVisible();

  await page.getByLabel("Add a comment").fill("Repro on build 412");
  await page.getByRole("button", { name: "Post comment" }).click();
  await expect(page.getByText("Repro on build 412")).toBeVisible();
});

test("a defect the team does not own shows the no-access page", async ({ page }) => {
  await page.route("**/defects/d9", (r) => r.fulfill({ status: 404, json: { code: "defect_not_found" } }));
  await page.goto("/defects/d9");
  await expect(page.getByText("This defect is not available to your team")).toBeVisible();
  await expect(page.getByLabel("Add a comment")).toHaveCount(0);
});
