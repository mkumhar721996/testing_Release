import { Fragment, useEffect, useRef, useState, type FormEvent } from "react";
import { Icon } from "../employees/Icon";
import { RecordsLayout } from "../employees/RecordsLayout";
import { STATUS_PATH, formatDay, formatWhen, initials, isBlank } from "./defectRules";
import { getDefect, postComment, type DefectComment, type DefectRecord } from "./defectsClient";

const TOAST_MS = 4000;
const EMPTY_MESSAGE = "Comment is empty. Write something before posting.";

type Load = { state: "loading" } | { state: "error" } | { state: "no-access" } | { state: "ready"; record: DefectRecord };

const statusClass = (status: string) => `s-${status.toLowerCase().replace(/\s/g, "")}`;

function CommentItem({ comment, isNew }: { comment: DefectComment; isNew: boolean }) {
  return (
    <li className={`comment${isNew ? " is-new" : ""}`}>
      <span className="avatar" aria-hidden="true">
        {initials(comment.authorName)}
      </span>
      <div>
        <div className="comment-meta">
          <span className="comment-author">{comment.authorName}</span>
          <time className="comment-time" dateTime={comment.createdAt}>
            {formatWhen(comment.createdAt)}
          </time>
        </div>
        <p className="comment-body">{comment.body}</p>
      </div>
    </li>
  );
}

export function DefectRecordPage({ id }: { id: string }) {
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [comments, setComments] = useState<DefectComment[]>([]);
  const [newestId, setNewestId] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [emptyError, setEmptyError] = useState(false);
  const [posting, setPosting] = useState(false);
  const [failed, setFailed] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [announce, setAnnounce] = useState("");
  const box = useRef<HTMLTextAreaElement>(null);
  const toastTimer = useRef<number>();

  useEffect(() => () => window.clearTimeout(toastTimer.current), []);

  useEffect(() => {
    let current = true;
    setLoad({ state: "loading" });
    getDefect(id)
      .then((result) => {
        if (!current) return;
        if (result.ok) {
          setComments(result.record.comments);
          setLoad({ state: "ready", record: result.record });
        } else {
          setLoad({ state: result.code === "defect_not_found" ? "no-access" : "error" });
        }
      })
      .catch(() => current && setLoad({ state: "error" }));
    return () => {
      current = false;
    };
  }, [id, attempt]);

  const refuseEmpty = () => {
    setEmptyError(true);
    box.current?.focus();
  };

  const submit = async (event: FormEvent, record: DefectRecord) => {
    event.preventDefault();
    if (isBlank(text)) return refuseEmpty();
    setEmptyError(false);
    setFailed(false);
    setPosting(true);
    try {
      const result = await postComment(id, text.trim());
      if (!result.ok) {
        if (result.code === "comment_empty") refuseEmpty();
        else setFailed(true);
        return;
      }
      const next = [...comments, result.comment];
      setComments(next);
      setNewestId(result.comment.id);
      setText("");
      setAnnounce(`Comment posted. ${next.length} ${next.length === 1 ? "comment" : "comments"} on ${record.defect.number}.`);
      setToast(`Comment posted on ${record.defect.number}`);
      window.clearTimeout(toastTimer.current);
      toastTimer.current = window.setTimeout(() => setToast(null), TOAST_MS);
    } catch {
      setFailed(true);
    } finally {
      setPosting(false);
    }
  };

  if (load.state === "loading") {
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
            <div className="skeleton skel-line" />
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

  if (load.state === "error") {
    return (
      <RecordsLayout>
        <div className="empty-state">
          <Icon name="alert" />
          <h2 className="card-title">Defect could not be loaded</h2>
          <p role="alert">The record service did not respond, so the comments are not shown. Try again; nothing you typed was posted.</p>
          <button type="button" className="btn btn-secondary" onClick={() => setAttempt((n) => n + 1)}>
            Try again
          </button>
        </div>
      </RecordsLayout>
    );
  }

  if (load.state === "no-access") {
    return (
      <RecordsLayout>
        <div className="empty-state">
          <Icon name="alert" />
          <h2 className="card-title">This defect is not available to your team</h2>
          <p role="alert">Your team does not own this defect's product, so the record and its comments are not shown. Ask the owning team or an admin for access.</p>
        </div>
      </RecordsLayout>
    );
  }

  const { record } = load;
  const { defect } = record;
  const stepIndex = STATUS_PATH.indexOf(defect.status);
  const facts: [string, string | null][] = [
    ["Product", defect.product],
    ["Severity", defect.severity],
    ["Component", defect.component],
    ["Reporter", defect.reporterName],
    ["Owner", defect.ownerName],
    ["Created", formatDay(defect.createdAt)],
    ["Environment", defect.environment],
  ];

  return (
    <RecordsLayout>
      <header className="record-head">
        <p className="crumbs">
          Records / Defects / <span className="mono">{defect.number}</span>
        </p>
        <div className="head-row">
          <h1 className="record-title">
            <span className="mono">{defect.number}</span> {defect.title}
          </h1>
          <div className="head-status">
            <span className="muted">Status</span>
            <span className={`badge s-badge ${statusClass(defect.status)}`}>{defect.status}</span>
          </div>
        </div>
        <ol className="path" aria-label="Status path">
          {STATUS_PATH.map((step, i) => (
            <li key={step} className={stepIndex > i ? "done" : undefined} aria-current={step === defect.status ? "step" : undefined}>
              {stepIndex > i && <Icon name="check" />}
              {step}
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
                <CommentItem key={c.id} comment={c} isNew={c.id === newestId} />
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

          <form className="composer" noValidate onSubmit={(e) => submit(e, record)}>
            <div className="field">
              <label className="field-label" htmlFor="comment-text">
                Add a comment
              </label>
              <textarea
                ref={box}
                id="comment-text"
                className={`textarea${emptyError ? " is-invalid" : ""}`}
                rows={3}
                value={text}
                aria-invalid={emptyError ? true : undefined}
                aria-describedby="comment-hint comment-error"
                onChange={(e) => {
                  setText(e.target.value);
                  if (!isBlank(e.target.value)) setEmptyError(false);
                }}
              />
              <span className="field-hint" id="comment-hint">
                Posting as {record.viewerName}. Visible to every team that owns this product.
              </span>
              <span className="field-error" id="comment-error" role="alert" hidden={!emptyError}>
                {EMPTY_MESSAGE}
              </span>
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
                  <div>The comment could not be posted. Your text is still in the box; try again.</div>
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
              {announce}
            </p>
          </form>
        </section>

        <section className="card" aria-labelledby="h-details">
          <h2 className="card-title" id="h-details">
            Details
          </h2>
          <dl className="facts">
            {facts.map(([label, value]) => (
              <Fragment key={label}>
                <dt>{label}</dt>
                <dd>{value ?? "—"}</dd>
              </Fragment>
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
