export const STATUS_PATH = ["New", "Triaged", "In Progress", "Fixed", "Verified", "Closed"];

const DAY = { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" } as const;

/** A day such as "12 Nov 2026", in UTC. */
export const formatDay = (iso: string): string => new Date(iso).toLocaleDateString("en-GB", DAY);

/** A written-at time such as "9 Dec 2026, 14:05 UTC". */
export const formatWhen = (iso: string): string =>
  new Date(iso).toLocaleString("en-GB", { ...DAY, hour: "2-digit", minute: "2-digit", timeZone: "UTC" }) + " UTC";

export const initials = (name: string): string =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

export const isBlank = (text: string): boolean => text.trim() === "";
