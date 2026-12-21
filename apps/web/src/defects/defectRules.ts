export const STATUS_PATH = ["New", "Triaged", "In Progress", "Fixed", "Verified", "Closed"] as const;

/** A written-at time in UTC, for example "9 Dec 2026, 14:05 UTC". */
export function formatWhen(iso: string): string {
  const text = new Date(iso).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
  });
  return `${text} UTC`;
}

/** The calendar day of a time in UTC, for example "12 Nov 2026". */
export const formatDay = (iso: string): string => formatWhen(iso).split(",")[0];

export const initials = (name: string): string =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

export const isBlank = (text: string): boolean => text.trim() === "";
