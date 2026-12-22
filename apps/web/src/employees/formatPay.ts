import type { Employee } from "./employeesClient";

export function formatPay(e: Employee) {
  if (e.payAnnualMinor === null) return "—";
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: e.payCurrency ?? "GBP",
    minimumFractionDigits: e.payAnnualMinor % 100 === 0 ? 0 : 2,
  }).format(e.payAnnualMinor / 100);
}
