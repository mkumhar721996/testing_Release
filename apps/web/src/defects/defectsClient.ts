const base = () => import.meta.env.VITE_API_BASE_URL ?? "";

export type Comment = { id: string; author: string; at: string; body: string };

export type DefectRecord = {
  id: string;
  key: string;
  title: string;
  status: string;
  product: string;
  severity: string;
  component: string;
  reporter: string;
  owner: string | null;
  created: string;
  environment: string | null;
  viewer: string;
  comments: Comment[];
};

export type LoadResult =
  | { ok: true; defect: DefectRecord }
  | { ok: false; reason: "not_available" | "error" };

export type PostResult = { ok: true; comment: Comment } | { ok: false; code: string };

export async function getDefect(id: string): Promise<LoadResult> {
  try {
    const res = await fetch(`${base()}/defects/${encodeURIComponent(id)}`, { credentials: "include" });
    if (res.status === 404) return { ok: false, reason: "not_available" };
    if (!res.ok) return { ok: false, reason: "error" };
    return { ok: true, defect: await res.json() };
  } catch {
    return { ok: false, reason: "error" };
  }
}

export async function postComment(id: string, body: string): Promise<PostResult> {
  try {
    const res = await fetch(`${base()}/defects/${encodeURIComponent(id)}/comments`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ body }),
    });
    if (res.ok) return { ok: true, comment: await res.json() };
    const data = await res.json().catch(() => ({}));
    return { ok: false, code: typeof data.code === "string" ? data.code : "unknown" };
  } catch {
    return { ok: false, code: "network" };
  }
}
