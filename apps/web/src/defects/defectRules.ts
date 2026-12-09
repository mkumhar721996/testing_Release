/** The statuses a defect moves through, in order. */
export const STATUS_PATH = ["New", "Triaged", "In Progress", "Fixed", "Verified", "Closed"] as const;

/** The badge class for a status, e.g. "In Progress" becomes "s-inprogress". */
export const statusClass = (status: string) => `s-${status.toLowerCase().replace(/\s/g, "")}`;

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const two = (n: number) => String(n).padStart(2, "0");

/** "9 Dec 2026, 14:05 UTC": times are always shown in UTC, with the zone named. */
export function formatWhen(iso: string): string {
  const d = new Date(iso);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}, ${two(d.getUTCHours())}:${two(d.getUTCMinutes())} UTC`;
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "";
  const first = parts[0][0];
  return (parts.length === 1 ? first : first + parts[parts.length - 1][0]).toUpperCase();
}

export const isBlank = (text: string) => text.trim() === "";
