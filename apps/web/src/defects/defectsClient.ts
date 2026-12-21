const base = () => import.meta.env.VITE_API_BASE_URL ?? "";

export type DefectValues = { title: string; description: string; steps: string; severity: string };

export type ReportResult = { ok: true } | { ok: false; code: string };

export async function reportDefect(v: DefectValues, attachments: File[]): Promise<ReportResult> {
  const form = new FormData();
  form.append("title", v.title.trim());
  form.append("description", v.description.trim());
  form.append("steps", v.steps);
  form.append("severity", v.severity);
  for (const file of attachments) form.append("attachments", file);
  let res: Response;
  try {
    res = await fetch(`${base()}/defects`, { method: "POST", credentials: "include", body: form });
  } catch {
    return { ok: false, code: "network" };
  }
  if (res.ok) return { ok: true };
  const data = await res.json().catch(() => ({}));
  return { ok: false, code: typeof data.code === "string" ? data.code : "unknown" };
}
