import { test, expect } from "@playwright/test";

test("a team member is refused an empty comment, then posts a real one", async ({ page }) => {
  const defect = {
    id: "d1",
    number: "DEF-1042",
    title: "CSV export drops rows",
    product: "Records",
    status: "In Progress",
    severity: "High",
    component: "Records export",
    environment: "Staging",
    reporterName: "Priya Nair",
    ownerName: "Marcus Webb",
    createdAt: "2026-11-12T09:00:00Z",
  };
  const comments: unknown[] = [];
  await page.route("**/auth/session", (r) =>
    r.fulfill({ status: 200, json: { user: { id: "u1", email: "dana@example.com", role: "employee" } } }),
  );
  await page.route("**/defects/d1", (r) =>
    r.fulfill({ status: 200, json: { defect, comments, viewerName: "Dana Okafor" } }),
  );
  await page.route("**/defects/d1/comments", (r) => {
    const comment = {
      id: "c1",
      authorName: "Dana Okafor",
      body: JSON.parse(r.request().postData() ?? "{}").body,
      createdAt: "2026-12-09T14:05:00Z",
    };
    comments.push(comment);
    return r.fulfill({ status: 201, json: comment });
  });

  await page.goto("/defects/d1");
  await page.getByRole("button", { name: "Post comment" }).click();
  await expect(page.getByText("Comment is empty")).toBeVisible();
  expect(comments).toHaveLength(0);

  await page.getByLabel("Add a comment").fill("Retested on staging");
  await page.getByRole("button", { name: "Post comment" }).click();
  const list = page.getByRole("list", { name: "Comments on this defect" });
  await expect(list.getByText("Retested on staging")).toBeVisible();
  await expect(list.getByText("Dana Okafor")).toBeVisible();
  await expect(list.getByText("UTC")).toBeVisible();
});
