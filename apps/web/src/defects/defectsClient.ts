const base = () => import.meta.env.VITE_API_BASE_URL ?? "";

export type DefectComment = { id: string; authorName: string; body: string; createdAt: string };

export type Defect = {
  id: string;
  number: string;
  title: string;
  product: string;
  status: string;
  severity: string;
  component: string | null;
  environment: string | null;
  reporterName: string;
  ownerName: string | null;
  createdAt: string;
};

/** `viewerName` is the signed-in person's name, shown as "Posting as". */
export type DefectRecord = { defect: Defect; comments: DefectComment[]; viewerName: string };

/** A load fails with `not_available` when the team does not own the defect's product. */
export class DefectLoadError extends Error {
  constructor(readonly code: "not_available" | "failed") {
    super(code);
  }
}

export type PostResult = { ok: true; comment: DefectComment } | { ok: false; code: string };

export async function getDefect(id: string): Promise<DefectRecord> {
  const res = await fetch(`${base()}/defects/${encodeURIComponent(id)}`, { credentials: "include" });
  if (res.status === 404) throw new DefectLoadError("not_available");
  if (!res.ok) throw new DefectLoadError("failed");
  return res.json();
}

export async function postComment(id: string, body: string): Promise<PostResult> {
  const res = await fetch(`${base()}/defects/${encodeURIComponent(id)}/comments`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ body }),
  });
  if (res.ok) return { ok: true, comment: await res.json() };
  const data = await res.json().catch(() => ({}));
  return { ok: false, code: typeof data.code === "string" ? data.code : "unknown" };
}
