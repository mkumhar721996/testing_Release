import { useEffect, useRef, useState } from "react";
import type { Role } from "../auth/authClient";
import { Icon } from "./Icon";
import { sizeError, typeError, validateDocument } from "./documentRules";
import {
  downloadDocument,
  listDocuments,
  uploadDocument,
  type DocumentCategory,
  type DocumentList,
  type RecordDocument,
} from "./documentsClient";

const CATEGORIES: DocumentCategory[] = ["Contract", "ID", "Certificate"];
const BADGE: Record<DocumentCategory, string> = {
  Contract: "badge-accent",
  Certificate: "badge-teal",
  ID: "badge-indigo",
};
const HINT = "PDF, DOCX, JPG or PNG. Up to 10 MB.";

type Load = { kind: "loading" } | { kind: "error" } | { kind: "ready"; list: DocumentList };

const count = (n: number) => `${n} ${n === 1 ? "document" : "documents"}`;
const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });

function formatSize(bytes: number) {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

const kind = (doc: RecordDocument) => {
  const name = doc.fileName.split(".").pop() ?? "";
  return name.toUpperCase();
};

function serverError(code: string, name: string): string {
  if (code === "document_type_invalid") return typeError(name);
  if (code === "document_too_large") return sizeError(name);
  return "The document was not added. Try again.";
}

export function RecordDocuments({ employeeId, role }: { employeeId: string; role: Role }) {
  const [load, setLoad] = useState<Load>({ kind: "loading" });
  const [category, setCategory] = useState<DocumentCategory>("Contract");
  const [fileError, setFileError] = useState<string | null>(null);
  const [added, setAdded] = useState<{ id: string; text: string } | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [inputKey, setInputKey] = useState(0);
  const fileInput = useRef<HTMLInputElement>(null);

  function fetchList() {
    setLoad({ kind: "loading" });
    listDocuments(employeeId).then(
      (list) => setLoad({ kind: "ready", list }),
      () => setLoad({ kind: "error" }),
    );
  }

  useEffect(() => {
    let live = true;
    setLoad({ kind: "loading" });
    listDocuments(employeeId).then(
      (list) => live && setLoad({ kind: "ready", list }),
      () => live && setLoad({ kind: "error" }),
    );
    return () => {
      live = false;
    };
  }, [employeeId]);

  if (load.kind === "loading") {
    return (
      <section className="card documents" aria-busy="true">
        <div className="card-head">
          <h2>Documents</h2>
          <p className="muted">Loading documents…</p>
        </div>
        <div className="doc-list" aria-hidden="true">
          {[40, 30, 35].map((w) => (
            <div className="row-skel" key={w}>
              <div className="skeleton" style={{ height: "var(--space-4)", width: `${w}%` }} />
              <div className="skeleton" style={{ height: "var(--space-3)", width: "55%" }} />
            </div>
          ))}
        </div>
      </section>
    );
  }

  if (load.kind === "error") {
    return (
      <section className="card documents">
        <div className="card-head">
          <h2>Documents</h2>
        </div>
        <div className="alert alert-danger" role="alert">
          <Icon name="alert" />
          <div>
            The documents on this record could not be loaded, so none are shown. Check your connection and try again.
          </div>
        </div>
        <button type="button" className="btn btn-secondary" onClick={fetchList}>
          Try again
        </button>
      </section>
    );
  }

  const { list } = load;

  if (list.scope === "none") {
    return (
      <section className="card documents">
        <div className="card-head">
          <h2>Documents</h2>
        </div>
        <div className="empty-state">
          <Icon name="user" />
          <p role="status">No documents to show.</p>
          <p className="muted">
            {role === "manager"
              ? "Managers do not see record documents. Ask HR if you need one."
              : "You can only see the documents on your own record."}
          </p>
        </div>
      </section>
    );
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const file = fileInput.current?.files?.[0];
    const problem = file ? validateDocument(file) : "Choose a file to upload.";
    if (!file || problem) {
      setFileError(problem);
      return;
    }
    setFileError(null);
    setUploading(true);
    try {
      let result: Awaited<ReturnType<typeof uploadDocument>>;
      try {
        result = await uploadDocument(employeeId, category, file);
      } catch {
        result = { ok: false, code: "unknown" };
      }
      if (!result.ok) {
        setFileError(serverError(result.code, file.name));
        return;
      }
      const doc = result.document;
      setLoad({ kind: "ready", list: { ...list, documents: [doc, ...list.documents] } });
      setAdded({ id: doc.id, text: `Added "${doc.fileName}" as ${doc.category}. It is now listed on this record.` });
      setInputKey((k) => k + 1);
    } finally {
      setUploading(false);
    }
  }

  async function onDownload(doc: RecordDocument) {
    setDownloadError(null);
    try {
      await downloadDocument(employeeId, doc);
    } catch {
      setDownloadError(`"${doc.fileName}" could not be downloaded. Check your connection and try again.`);
    }
  }

  const describedBy =`${fileError ? "doc-file-error " : ""}doc-file-hint`;

  return (
    <section className="card documents" aria-labelledby="docs-h" data-wf-id="documents-card">
      <div className="card-head">
        <h2 id="docs-h">Documents</h2>
        <p className="muted" role="status">
          {count(list.documents.length)}
        </p>
      </div>
      {added && (
        <div className="alert alert-success" role="status">
          <Icon name="check" />
          <div>{added.text}</div>
        </div>
      )}
      {downloadError && (
        <div className="alert alert-danger" role="alert">
          <Icon name="alert" />
          <div>{downloadError}</div>
        </div>
      )}
      {list.scope === "all" ? (
        <p className="muted role-line">You see every document on this record.</p>
      ) : (
        <div className="alert alert-info">
          <Icon name="info" />
          <div>These are the documents HR keeps on your record. Only HR can add documents.</div>
        </div>
      )}
      {list.canUpload && (
        <form className="upload" aria-label="Upload a document" noValidate onSubmit={onSubmit}>
          <div className="upload-row">
            <div className="field">
              <label className="field-label" htmlFor="doc-category">
                Category
              </label>
              <select
                className="select"
                id="doc-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as DocumentCategory)}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label className="field-label" htmlFor="doc-file">
                File
              </label>
              <input
                key={inputKey}
                ref={fileInput}
                className={`input${fileError ? " is-invalid" : ""}`}
                id="doc-file"
                type="file"
                accept=".pdf,.docx,.jpg,.jpeg,.png"
                aria-invalid={fileError ? "true" : undefined}
                aria-describedby={describedBy}
                onChange={() => {
                  setFileError(null);
                  setAdded(null);
                }}
              />
              <span className="field-hint" id="doc-file-hint">
                {HINT}
              </span>
            </div>
            <button type="submit" className="btn btn-primary" disabled={uploading}>
              Upload document
            </button>
          </div>
          {fileError && (
            <p className="field-error" id="doc-file-error" role="alert">
              <Icon name="alert" />
              <span>{fileError}</span>
            </p>
          )}
        </form>
      )}
      {list.documents.length === 0 ? (
        <div className="empty-state">
          <Icon name="image" />
          <p>No documents on this record yet.</p>
          <p className="muted">Upload a contract, ID or certificate above to add the first one.</p>
        </div>
      ) : (
        <ul className="doc-list" aria-label={list.scope === "own" ? "Your documents" : "Documents on this record"}>
          {list.documents.map((doc) => (
            <li className={`doc-row${doc.id === added?.id ? " is-new" : ""}`} key={doc.id}>
              <div className="col main">
                <span className="doc-name">{doc.fileName}</span>
                <span className="muted">
                  Uploaded {formatDate(doc.createdAt)}
                  {doc.uploadedByName ? ` by ${doc.uploadedByName}` : ""}
                </span>
              </div>
              <div className="col side">
                <span>
                  <span className={`badge ${BADGE[doc.category]}`}>{doc.category}</span>
                </span>
                <span className="muted mono">
                  {kind(doc)}, {formatSize(doc.sizeBytes)}
                </span>
              </div>
              <div className="col">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => void onDownload(doc)}
                >
                  Download
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
