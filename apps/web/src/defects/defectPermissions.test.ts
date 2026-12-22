import { describe, expect, it } from "vitest";
import type { Role } from "../auth/authClient";
import { assigneeRoles, defectActionsFor } from "./defectPermissions";

const ROLES: Role[] = ["employee", "manager", "hr_admin", "read_only_executive"];

describe("defectActionsFor", () => {
  it("hides report from read_only_executive (AC2)", () => {
    expect(defectActionsFor("read_only_executive")).not.toContain("report");
    expect(defectActionsFor("employee")).toContain("report");
  });

  it.each(["employee", "read_only_executive"] as Role[])("hides assign and change-status from %s (AC5)", (r) => {
    expect(defectActionsFor(r)).not.toContain("assign");
    expect(defectActionsFor(r)).not.toContain("change-status");
  });

  it.each(["manager", "hr_admin"] as Role[])("shows assign and change-status to %s (AC3, AC4)", (r) => {
    expect(defectActionsFor(r)).toContain("assign");
    expect(defectActionsFor(r)).toContain("change-status");
  });

  it.each(ROLES)("lets %s read (AC6)", (r) => {
    expect(defectActionsFor(r)).toContain("read");
  });

  it("lists manager and hr_admin as assignees (AC7)", () => {
    expect(assigneeRoles()).toEqual(["manager", "hr_admin"]);
  });

  it.each(ROLES)("gives close exactly when change-status, for %s (AC10)", (r) => {
    expect(defectActionsFor(r).includes("close")).toBe(defectActionsFor(r).includes("change-status"));
  });
});
