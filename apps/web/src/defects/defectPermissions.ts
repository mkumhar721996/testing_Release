import type { Role } from "../auth/authClient";

export type DefectAction = "report" | "read" | "assign" | "change-status" | "close";

const ACTIONS: Record<Role, DefectAction[]> = {
  employee: ["report", "read"],
  manager: ["report", "read", "assign", "change-status", "close"],
  hr_admin: ["report", "read", "assign", "change-status", "close"],
  read_only_executive: ["read"],
};

const ASSIGNEE_ROLES: Role[] = ["manager", "hr_admin"];

/** Convenience layer only: the API enforces access. */
export function defectActionsFor(role: Role): DefectAction[] {
  return ACTIONS[role];
}

/** Roles whose users may be chosen as a defect's assignee. */
export function assigneeRoles(): Role[] {
  return [...ASSIGNEE_ROLES];
}
