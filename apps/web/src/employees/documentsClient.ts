const base = () => import.meta.env.VITE_API_BASE_URL ?? "";

export type DocumentCategory = "Contract" | "ID" | "Certificate";

export type RecordDocument = {
  id: string;
  category: DocumentCategory;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  uploadedByName: string | null;
  createdAt: string;
};

export type DocumentList = {
  scope: "all" | "own" | "none";
  canUpload: boolean;
  documents: RecordDocument[];
};

export type UploadResult = { ok: true; document: RecordDocument } | { ok: false; code: string };

const url = (employeeId: string) => `${base()}/employees/${encodeURIComponent(employeeId)}/documents`;

export async function listDocuments(employeeId: string): Promise<DocumentList> {
  const res = await fetch(url(employeeId), { credentials: "include" });
  if (!res.ok) throw new Error("Could not load the documents.");
  return res.json();
}

export async function uploadDocument(
  employeeId: string,
  category: DocumentCategory,
  file: File,
): Promise<UploadResult> {
  const form = new FormData();
  form.append("category", category);
  form.append("file", file);
  const res = await fetch(url(employeeId), { method: "POST", credentials: "include", body: form });
  if (res.ok) return { ok: true, document: await res.json() };
  // multer answers 413 with no code when a file is far over the limit.
  if (res.status === 413) return { ok: false, code: "document_too_large" };
  const data = await res.json().catch(() => ({}));
  return { ok: false, code: typeof data.code === "string" ? data.code : "unknown" };
}

/** Fetch plus blob keeps the session cookie on the download even when the API is another origin. */
export async function downloadDocument(employeeId: string, doc: RecordDocument): Promise<void> {
  const res = await fetch(`${url(employeeId)}/${encodeURIComponent(doc.id)}/download`, {
    credentials: "include",
  });
  if (!res.ok) throw new Error("Could not download the document.");
  const href = URL.createObjectURL(await res.blob());
  const a = document.createElement("a");
  a.href = href;
  a.download = doc.fileName;
  a.click();
  URL.revokeObjectURL(href);
}
