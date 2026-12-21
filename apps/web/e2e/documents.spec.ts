import { test, expect, type Page } from "@playwright/test";

const priya = {
  id: "e1",
  displayName: "Priya Raman",
  managerId: "m1",
  jobTitle: "Senior Analyst",
  department: "Finance",
  payAnnualMinor: 6100000,
  payCurrency: "GBP",
  contactEmail: "priya.raman@acme.example",
  phone: "+44 20 7946 0123",
};
const existing = {
  id: "d1",
  category: "ID",
  fileName: "passport.jpg",
  contentType: "image/jpeg",
  sizeBytes: 2400000,
  uploadedByName: "Helen Marsh",
  createdAt: "2026-01-09T10:00:00Z",
};

async function signIn(page: Page, role: string, list: unknown, onUpload?: () => void) {
  await page.route("**/auth/session", (r) =>
    r.fulfill({ status: 200, json: { user: { id: "u1", email: "u@example.com", role } } }),
  );
  await page.route("**/employees/options", (r) =>
    r.fulfill({ status: 200, json: { departments: ["Finance"], managers: [] } }),
  );
  await page.route("**/employees/e1", (r) => r.fulfill({ status: 200, json: priya }));
  await page.route("**/employees/e1/documents", (r) => {
    if (r.request().method() === "POST") {
      onUpload?.();
      return r.fulfill({
        status: 201,
        json: { ...existing, id: "d2", category: "Contract", fileName: "contract.pdf", createdAt: new Date().toISOString() },
      });
    }
    return r.fulfill({ status: 200, json: list });
  });
}

test("HR uploads a contract and sees it listed (AC1)", async ({ page }) => {
  let uploads = 0;
  await signIn(page, "hr_admin", { scope: "all", canUpload: true, documents: [existing] }, () => uploads++);
  await page.goto("/employees/e1");
  await expect(page.getByText("passport.jpg")).toBeVisible();
  await page.getByLabel("File").setInputFiles({ name: "contract.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4") });
  await page.getByRole("button", { name: "Upload document" }).click();
  await expect(page.getByText('Added "contract.pdf" as Contract. It is now listed on this record.')).toBeVisible();
  await expect(page.getByRole("listitem").filter({ hasText: "contract.pdf" })).toBeVisible();
  expect(uploads).toBe(1);
});

test("HR picking a spreadsheet sees the inline type error and an unchanged list (AC8)", async ({ page }) => {
  let uploads = 0;
  await signIn(page, "hr_admin", { scope: "all", canUpload: true, documents: [existing] }, () => uploads++);
  await page.goto("/employees/e1");
  await page.getByLabel("File").setInputFiles({ name: "offer.xlsx", mimeType: "application/vnd.ms-excel", buffer: Buffer.from("x") });
  await page.getByRole("button", { name: "Upload document" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "is not an allowed file type" })).toBeVisible();
  await expect(page.getByRole("listitem")).toHaveCount(1);
  expect(uploads).toBe(0);
});

test("an employee sees their documents with no upload form (AC3)", async ({ page }) => {
  await signIn(page, "employee", { scope: "own", canUpload: false, documents: [existing] });
  await page.goto("/employees/e1");
  await expect(page.getByText("passport.jpg")).toBeVisible();
  await expect(page.getByRole("form", { name: "Upload a document" })).toHaveCount(0);
});

test("a manager sees no documents (AC5)", async ({ page }) => {
  await signIn(page, "manager", { scope: "none", canUpload: false, documents: [] });
  await page.goto("/employees/e1");
  await expect(page.getByText("No documents to show.")).toBeVisible();
  await expect(page.getByText("passport.jpg")).toHaveCount(0);
});
