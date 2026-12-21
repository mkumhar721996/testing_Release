import type { Role } from "../auth/authClient";

export type Section = "profile" | "leave" | "team" | "employees" | "expenses" | "defects" | "dashboards" | "admin";

const SECTIONS: Record<Role, Section[]> = {
  employee: ["profile", "leave", "expenses", "defects"],
  manager: ["profile", "leave", "expenses", "defects", "team", "dashboards"],
  hr_admin: ["profile", "leave", "expenses", "defects", "employees", "dashboards", "admin"],
  read_only_executive: ["profile", "leave", "defects", "dashboards"],
};

/** Convenience layer only: the API enforces access. */
export function navigationFor(role: Role): Section[] {
  return SECTIONS[role];
}
