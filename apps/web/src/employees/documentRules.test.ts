import { describe, expect, it } from "vitest";
import { MAX_DOCUMENT_BYTES, validateDocument } from "./documentRules";

const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

describe("validateDocument", () => {
  it.each([
    ["a.pdf", "application/pdf"],
    ["a.docx", DOCX],
    ["a.jpg", "image/jpeg"],
    ["A.PNG", "image/png"],
  ])("accepts %s up to exactly 10 MB", (name, type) => {
    expect(validateDocument({ name, type, size: MAX_DOCUMENT_BYTES })).toBeNull();
  });

  it.each([
    ["signed-offer.xlsx", "application/vnd.ms-excel"],
    ["run.exe", "application/octet-stream"],
    ["notes.txt", "text/plain"],
    ["pic.gif", "image/gif"],
    ["contract.pdf", "image/png"],
    ["contract", "application/pdf"],
  ])("names %s as not an allowed type (AC8)", (name, type) => {
    expect(validateDocument({ name, type, size: 10 })).toBe(
      `"${name}" is not an allowed file type. Choose a PDF, DOCX, JPG or PNG file. The document was not added.`,
    );
  });

  it("names the 10 MB maximum for a larger file (AC9)", () => {
    expect(
      validateDocument({ name: "scan-bundle.pdf", type: "application/pdf", size: 14.2 * 1024 * 1024 }),
    ).toBe(
      '"scan-bundle.pdf" is 14.2 MB, larger than the 10 MB maximum. Compress it or split it into smaller files. The document was not added.',
    );
    expect(
      validateDocument({ name: "a.pdf", type: "application/pdf", size: MAX_DOCUMENT_BYTES + 1 }),
    ).toContain("larger than the 10 MB maximum");
  });

  it("checks the type before the size", () => {
    expect(validateDocument({ name: "a.xlsx", type: "x/y", size: MAX_DOCUMENT_BYTES + 1 })).toContain(
      "not an allowed file type",
    );
  });
});
