import { describe, expect, it } from "vitest";
import { STATUS_PATH, formatWhen, initials, isBlank, statusClass } from "./defectRules";

describe("defectRules", () => {
  it("formats a time in UTC with the zone shown", () => {
    expect(formatWhen("2026-12-09T14:05:00Z")).toBe("9 Dec 2026, 14:05 UTC");
    expect(formatWhen("2026-01-02T03:04:00Z")).toBe("2 Jan 2026, 03:04 UTC");
  });

  it("takes the first and last name initials", () => {
    expect(initials("Dana Okafor")).toBe("DO");
    expect(initials("Ada Mary Lindqvist")).toBe("AL");
    expect(initials("Cher")).toBe("C");
  });

  it("treats whitespace-only text as blank", () => {
    expect(isBlank("")).toBe(true);
    expect(isBlank(" \n\t ")).toBe(true);
    expect(isBlank(" a ")).toBe(false);
  });

  it("lists the status path ending in Closed", () => {
    expect(STATUS_PATH[STATUS_PATH.length - 1]).toBe("Closed");
  });

  it("derives the badge class from the status", () => {
    expect(statusClass("In Progress")).toBe("s-inprogress");
    expect(statusClass("Closed")).toBe("s-closed");
  });
});
