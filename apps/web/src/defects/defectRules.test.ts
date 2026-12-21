import { describe, expect, it } from "vitest";
import { MAX_ATTACHMENT_BYTES, MAX_ATTACHMENTS, SEVERITIES, addAttachments, validateRequired } from "./defectRules";

const file = (name: string, size = 10) => new File([new Uint8Array(size)], name);
const many = (n: number) => Array.from({ length: n }, (_, i) => file(`f${i}.png`));

describe("defectRules", () => {
  it("uses 5 files, 1,048,576 bytes and four severities", () => {
    expect(MAX_ATTACHMENTS).toBe(5);
    expect(MAX_ATTACHMENT_BYTES).toBe(1_048_576);
    expect(SEVERITIES).toEqual(["Critical", "High", "Medium", "Low"]);
  });

  it.each([
    "shot.png", "photo.jpg", "a.gif", "a.webp", "a.bmp", "a.svg", "r.pdf", "n.txt", "app.log",
    "d.doc", "d.docx", "s.xls", "s.xlsx", "p.ppt", "p.pptx", "UPPER.PNG",
  ])("lists %s as attached (AC6)", (name) => {
    const r = addAttachments([], [file(name)]);
    expect(r.files).toHaveLength(1);
    expect(r.rejected).toEqual([]);
  });

  it("lists a 5th file (AC7) and refuses a 6th (AC8)", () => {
    expect(addAttachments(many(4), [file("e.png")]).files).toHaveLength(5);
    const r = addAttachments(many(5), [file("f.png")]);
    expect(r.files).toHaveLength(5);
    expect(r.rejected[0].reason).toBe("too many files");
    expect(r.rejected[0].message).toContain("at most 5 files");
  });

  it.each(["run.exe", "a.zip", "v.mp4", "x.html", "noext", "x.png.exe"])("refuses %s (AC9)", (name) => {
    const r = addAttachments([], [file(name)]);
    expect(r.files).toEqual([]);
    expect(r.rejected[0].reason).toBe("unsupported type");
    expect(r.rejected[0].message).toContain("unsupported file type");
    expect(r.rejected[0].message).toContain(name);
  });

  it("refuses one byte over and accepts the exact limit (AC10, AC11)", () => {
    const over = addAttachments([], [file("big.png", 1_048_577)]);
    expect(over.files).toEqual([]);
    expect(over.rejected[0].reason).toBe("too large");
    expect(over.rejected[0].message).toContain("10 MB");
    expect(addAttachments([], [file("edge.png", 1_048_576)]).files).toHaveLength(1);
  });

  it("checks each incoming file in turn, so a batch can fill the list then overflow", () => {
    const r = addAttachments(many(4), [file("a.png"), file("b.png")]);
    expect(r.files).toHaveLength(5);
    expect(r.rejected.map((x) => x.reason)).toEqual(["too many files"]);
  });

  it("names the missing required fields (AC19)", () => {
    expect(validateRequired({ title: " ", description: "", severity: "" })).toEqual({
      title: "Enter a short title so others can find this defect.",
      description: "Describe what happened and what you expected.",
      severity: "Choose a severity: Critical, High, Medium or Low.",
    });
    expect(validateRequired({ title: "t", description: "d", severity: "Low" })).toEqual({});
  });
});
