const base = () => import.meta.env.VITE_API_BASE_URL ?? "";

export type Defect = {
  id: string;
  number: string;
  title: string;
  product: string;
  status: string;
  severity: string | null;
  component: string | null;
  environment: string | null;
  reporterName: string | null;
  ownerName: string | null;
  createdAt: string;
};

export type DefectComment = {
  id: string;
  defectId: string;
  authorName: string;
  body: string;
  createdAt: string;
};

export type DefectRecord = { defect: Defect; comments: DefectComment[]; viewerName: string };

export type LoadResult = { ok: true; record: DefectRecord } | { ok: false; code: "defect_not_found" | "unknown" };
export type PostResult = { ok: true; comment: DefectComment } | { ok: false; code: string };

const codeOf = async (res: Response): Promise<string> => {
  const data = await res.json().catch(() => ({}));
  return typeof data.code === "string" ? data.code : "unknown";
};

/** The defect and its comments; a team that does not own its product gets defect_not_found. */
export async function getDefect(id: string): Promise<LoadResult> {
  const res = await fetch(`${base()}/defects/${encodeURIComponent(id)}`, { credentials: "include" });
  if (res.ok) return { ok: true, record: await res.json() };
  return { ok: false, code: res.status === 404 ? "defect_not_found" : "unknown" };
}

export async function postComment(id: string, body: string): Promise<PostResult> {
  const res = await fetch(`${base()}/defects/${encodeURIComponent(id)}/comments`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ body }),
  });
  if (res.ok) return { ok: true, comment: await res.json() };
  return { ok: false, code: await codeOf(res) };
}
