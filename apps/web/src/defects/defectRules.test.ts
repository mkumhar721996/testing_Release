import { describe, expect, it } from "vitest";
import { STATUS_PATH, formatWhen, initials, isBlank } from "./defectRules";

describe("defectRules", () => {
  it("lists the status path in order", () => {
    expect(STATUS_PATH).toEqual(["New", "Triaged", "In Progress", "Fixed", "Verified", "Closed"]);
  });

  it("formats a written-at time in UTC (AC3)", () => {
    expect(formatWhen("2026-12-09T14:05:00Z")).toBe("9 Dec 2026, 14:05 UTC");
  });

  it("takes up to two initials", () => {
    expect(initials("Priya Nair")).toBe("PN");
    expect(initials("Ayesha Bibi Khan")).toBe("AB");
  });

  it("treats whitespace-only text as blank (AC7)", () => {
    expect(isBlank("  \n")).toBe(true);
    expect(isBlank("a")).toBe(false);
  });
});
