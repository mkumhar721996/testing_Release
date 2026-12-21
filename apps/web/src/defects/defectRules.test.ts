import { describe, expect, it } from "vitest";
import { STATUS_PATH, formatDay, formatWhen, initials, isBlank } from "./defectRules";

describe("defectRules", () => {
  it("lists the status path in order", () => {
    expect(STATUS_PATH).toEqual(["New", "Triaged", "In Progress", "Fixed", "Verified", "Closed"]);
  });

  it("formats a written-at time in UTC", () => {
    expect(formatWhen("2026-12-09T14:05:00Z")).toBe("9 Dec 2026, 14:05 UTC");
  });

  it("formats a day in UTC", () => {
    expect(formatDay("2026-11-12T23:30:00Z")).toBe("12 Nov 2026");
  });

  it("takes up to two initials", () => {
    expect(initials("Priya Nair")).toBe("PN");
    expect(initials("Marcus Aurelius Webb")).toBe("MA");
  });

  it("treats whitespace-only text as blank", () => {
    expect(isBlank("  \n")).toBe(true);
    expect(isBlank("a")).toBe(false);
  });
});
