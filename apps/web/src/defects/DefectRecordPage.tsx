import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "../employees/Icon";
import { RecordsLayout } from "../employees/RecordsLayout";
import { STATUS_PATH, formatWhen, initials, isBlank, statusClass } from "./defectRules";
import { getDefect, postComment, type Comment, type DefectRecord } from "./defectsClient";

const TOAST_MS = 4000;

type Load =
  | { kind: "loading" }
  | { kind: "error" }
  | { kind: "denied" }
  | { kind: "ready"; defect: DefectRecord };

const countLabel = (n: number) => `${n} ${n === 1 ? "comment" : "comments"}`;

export function DefectRecordPage({ id }: { id: string }) {
  const [load, setLoad] = useState<Load>({ kind: "loading" });
  const [comments, setComments] = useState<Comment[]>([]);
  const [text, setText] = useState("");
  const [empty, setEmpty] = useState(false);
  const [posting, setPosting] = useState(false);
  const [failed, setFailed] = useState(false);
  const [newestId, setNewestId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const toastTimer = useRef<number>();

  const fetchDefect = useCallback(async () => {
    setLoad({ kind: "loading" });
    const result = await getDefect(id);
    if (!result.ok) return setLoad({ kind: result.reason === "not_available" ? "denied" : "error" });
    setComments(result.defect.comments);
    setLoad({ kind: "ready", defect: result.defect });
  }, [id]);

  useEffect(() => {
    void fetchDefect();
  }, [fetchDefect]);
  useEffect(() => () => window.clearTimeout(toastTimer.current), []);

  async function submit(e: React.FormEvent, defect: DefectRecord) {
    e.preventDefault();
    if (isBlank(text)) {
      setEmpty(true);
      box.current?.focus();
      return;
    }
    setEmpty(false);
    setFailed(false);
    setPosting(true);
    const result = await postComment(id, text.trim());
    setPosting(false);
    if (!result.ok) return setFailed(true);
    setComments((list) => [...list, result.comment]);
    setNewestId(result.comment.id);
    setText("");
    setToast(`Comment posted on ${defect.key}`);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), TOAST_MS);
  }

  if (load.kind === "loading") {
    return (
      <RecordsLayout>
        <div className="record-head" aria-busy="true">
          <div className="skeleton skel-line" style={{ width: "60%" }} />
          <div className="skeleton skel-line" style={{ width: "90%" }} />
        </div>
        <div className="body-grid">
          <div className="card">
            <div className="skeleton skel-line" style={{ width: "30%" }} />
            <div className="skeleton skel-line" />
            <div className="skeleton skel-line" style={{ width: "85%" }} />
          </div>
          <div className="card">
            <div className="skeleton skel-line" style={{ width: "40%" }} />
            <div className="skeleton skel-line" />
          </div>
        </div>
        <p className="muted" role="status">
          Loading defect and its comments…
        </p>
      </RecordsLayout>
    );
  }

  if (load.kind === "error") {
    return (
      <RecordsLayout>
        <div className="empty-state">
          <Icon name="alert" />
          <h2 className="card-title">Defect could not be loaded</h2>
          <p role="alert">
            The record service did not respond, so the comments are not shown. Try again; nothing you typed was posted.
          </p>
          <button type="button" className="btn btn-secondary" onClick={() => void fetchDefect()}>
            Try again
          </button>
        </div>
      </RecordsLayout>
    );
  }

  if (load.kind === "denied") {
    return (
      <RecordsLayout>
        <div className="empty-state">
          <Icon name="alert" />
          <h2 className="card-title">This defect is not available to your team</h2>
          <p role="alert">
            Your team does not own this defect's product, so the record and its comments are not shown. Ask the owning
            team or an admin for access.
          </p>
        </div>
      </RecordsLayout>
    );
  }

  const { defect } = load;
  const step = STATUS_PATH.indexOf(defect.status as (typeof STATUS_PATH)[number]);
  const facts: [string, string][] = [
    ["Product", defect.product],
    ["Severity", defect.severity],
    ["Component", defect.component],
    ["Reporter", defect.reporter],
    ["Owner", defect.owner ?? "Unassigned"],
    ["Created", formatWhen(defect.created)],
    ["Environment", defect.environment ?? "Not recorded"],
  ];

  return (
    <RecordsLayout>
      <header className="record-head">
        <p className="crumbs">
          Records / Defects / <span className="mono">{defect.key}</span>
        </p>
        <div className="cluster" style={{ justifyContent: "space-between", alignItems: "flex-start" }}>
          <h1 className="record-title">
            <span className="mono">{defect.key}</span> {defect.title}
          </h1>
          <div className="cluster">
            <span className="muted">Status</span>
            <span className={`badge s-badge ${statusClass(defect.status)}`}>{defect.status}</span>
          </div>
        </div>
        <ol className="path" aria-label="Status path">
          {STATUS_PATH.map((s, i) => (
            <li key={s} className={step > i ? "done" : undefined} aria-current={s === defect.status ? "step" : undefined}>
              <Icon name="check" />
              {s}
            </li>
          ))}
        </ol>
      </header>

      <div className="body-grid">
        <section className="card" aria-labelledby="h-comments">
          <h2 className="card-title" id="h-comments">
            Comments <span className="muted">({comments.length})</span>
          </h2>
          {comments.length > 0 ? (
            <ul className="comments" aria-label="Comments on this defect">
              {comments.map((c) => (
                <li key={c.id} className={c.id === newestId ? "comment is-new" : "comment"}>
                  <span className="avatar" aria-hidden="true">
                    {initials(c.author)}
                  </span>
                  <div>
                    <div className="comment-meta">
                      <span className="comment-author">{c.author}</span>
                      <time className="comment-time" dateTime={c.at}>
                        {formatWhen(c.at)}
                      </time>
                    </div>
                    <p className="comment-body">{c.body}</p>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <div className="empty-card">
              <p>
                <strong>No comments on this defect yet.</strong>
              </p>
              <p className="muted">Add the first one below: steps you tried, a build number, or what you found.</p>
            </div>
          )}

          <form className="composer" noValidate onSubmit={(e) => void submit(e, defect)}>
            <div className="field">
              <label className="field-label" htmlFor="comment-text">
                Add a comment
              </label>
              <textarea
                ref={box}
                id="comment-text"
                className={empty ? "textarea is-invalid" : "textarea"}
                rows={3}
                value={text}
                aria-invalid={empty || undefined}
                aria-describedby="comment-err comment-hint"
                onChange={(e) => {
                  setText(e.target.value);
                  if (!isBlank(e.target.value)) setEmpty(false);
                }}
              />
              <span className="field-hint" id="comment-hint">
                Posting as {defect.viewer}. Visible to every team that owns this product.
              </span>
              {empty && (
                <span className="field-error" id="comment-err" role="alert">
                  Comment is empty. Write something before posting.
                </span>
              )}
            </div>
            <div className="btn-row">
              <button type="submit" className="btn btn-primary" disabled={posting}>
                {posting ? "Posting…" : "Post comment"}
              </button>
            </div>
            {failed && (
              <div className="note">
                <div className="alert alert-danger" role="alert">
                  <Icon name="alert" />
                  <div>Comment was not posted. Your text is kept; try again.</div>
                </div>
              </div>
            )}
            {defect.status === "Closed" && (
              <div className="note">
                <div className="alert alert-info">
                  <Icon name="info" />
                  <div>This defect is Closed. You can still comment on it.</div>
                </div>
              </div>
            )}
            <p className="visually-hidden" role="status" aria-live="polite">
              {toast ? `Comment posted. ${countLabel(comments.length)} on ${defect.key}.` : ""}
            </p>
          </form>
        </section>

        <section className="card" aria-labelledby="h-details">
          <h2 className="card-title" id="h-details">
            Details
          </h2>
          <dl className="facts">
            {facts.map(([label, value]) => (
              <div key={label} className="fact">
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>

      {toast && (
        <div className="toast is-open" role="status">
          {toast}
        </div>
      )}
    </RecordsLayout>
  );
}
