import { describe, expect, it } from "vitest";
import { formatWhen, initials, isBlank } from "./defectRules";

describe("defectRules", () => {
  it("prints a written-at time in UTC (AC3)", () => {
    expect(formatWhen("2026-12-09T14:05:00Z")).toBe("9 Dec 2026, 14:05 UTC");
  });
  it("takes initials from the first and last name", () => {
    expect(initials("Dana Okafor")).toBe("DO");
    expect(initials("Priya")).toBe("P");
  });
  it("treats whitespace-only text as blank (AC7)", () => {
    expect(isBlank("  \n")).toBe(true);
    expect(isBlank(" a ")).toBe(false);
  });
});
