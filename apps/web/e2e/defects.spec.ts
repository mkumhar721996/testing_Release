import { test, expect } from "@playwright/test";

for (const role of ["hr_admin", "employee", "manager"]) {
  test(`${role} reports a defect and returns to the Defects list`, async ({ page }) => {
    let posted = false;
    await page.route("**/auth/session", (r) =>
      r.fulfill({ status: 200, json: { user: { id: "u1", email: "ana@example.com", role } } }),
    );
    await page.route("**/defects", (r) => {
      if (r.request().method() !== "POST") return r.fallback();
      posted = true;
      return r.fulfill({ status: 201, json: { id: "d1", status: "open" } });
    });

    await page.goto("/defects");
    await page.getByRole("button", { name: /report defect/i }).click();
    await page.getByLabel(/^title/i).fill("Checkout total wrong");
    await page.getByLabel(/^description/i).fill("Discount ignored");
    await page.getByLabel(/^severity/i).selectOption("High");
    await page.getByLabel("Attachment files").setInputFiles({
      name: "app.log",
      mimeType: "text/plain",
      buffer: Buffer.from("log"),
    });
    await expect(page.getByRole("list", { name: "Attached files" })).toContainText("app.log");
    await page.getByRole("button", { name: "Submit defect" }).click();
    await expect(page.getByRole("region", { name: "Defects list" })).toBeVisible();
    await expect(page.getByRole("status")).toHaveText("Defect reported");
    expect(posted).toBe(true);
  });
}
