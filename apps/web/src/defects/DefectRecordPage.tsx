import { Fragment, useEffect, useRef, useState, type FormEvent } from "react";
import { Icon } from "../employees/Icon";
import { RecordsLayout } from "../employees/RecordsLayout";
import { STATUS_PATH, formatDay, formatWhen, initials, isBlank } from "./defectRules";
import {
  DefectLoadError,
  getDefect,
  postComment,
  type Defect,
  type DefectComment,
  type DefectRecord,
} from "./defectsClient";

const TOAST_MS = 4000;
const EMPTY_MESSAGE = "Comment is empty. Write something before posting.";

type Load = { state: "loading" } | { state: "failed" } | { state: "denied" } | { state: "ready"; record: DefectRecord };

const statusClass = (status: string) => `s-${status.toLowerCase().replace(/\s/g, "")}`;

function Facts({ defect }: { defect: Defect }) {
  const rows: [string, string][] = [
    ["Product", defect.product],
    ["Severity", defect.severity],
    ["Component", defect.component ?? "—"],
    ["Reporter", defect.reporterName],
    ["Owner", defect.ownerName ?? "Unassigned"],
    ["Created", formatDay(defect.createdAt)],
    ["Environment", defect.environment ?? "—"],
  ];
  return (
    <dl className="facts">
      {rows.map(([label, value]) => (
        <Fragment key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </Fragment>
      ))}
    </dl>
  );
}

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

function Loaded({ record: initial }: { record: DefectRecord }) {
  const { defect, viewerName } = initial;
  const [comments, setComments] = useState(initial.comments);
  const [newestId, setNewestId] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [posting, setPosting] = useState(false);
  const [toast, setToast] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const box = useRef<HTMLTextAreaElement>(null);
  const toastTimer = useRef<number>();

  useEffect(() => () => window.clearTimeout(toastTimer.current), []);

  const refuse = () => {
    setError(EMPTY_MESSAGE);
    box.current?.focus();
  };

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setFailed(false);
    if (isBlank(text)) return refuse();
    setError(null);
    setPosting(true);
    const result = await postComment(defect.id, text.trim());
    setPosting(false);
    if (!result.ok) {
      if (result.code === "comment_empty") return refuse();
      return setFailed(true);
    }
    const next = [...comments, result.comment];
    setComments(next);
    setNewestId(result.comment.id);
    setText("");
    setAnnouncement(`Comment posted. ${next.length} ${next.length === 1 ? "comment" : "comments"} on ${defect.number}.`);
    setToast(true);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(false), TOAST_MS);
  }

  const reached = STATUS_PATH.indexOf(defect.status as (typeof STATUS_PATH)[number]);

  return (
    <>
      <header className="record-head">
        <p className="crumbs">
          Records / Defects / <span className="mono">{defect.number}</span>
        </p>
        <div className="cluster" style={{ justifyContent: "space-between", alignItems: "flex-start" }}>
          <h1 className="record-title">
            <span className="mono">{defect.number}</span> {defect.title}
          </h1>
          <div className="cluster">
            <span className="muted">Status</span>
            <span className={`badge s-badge ${statusClass(defect.status)}`}>{defect.status}</span>
          </div>
        </div>
        <ol className="path" aria-label="Status path">
          {STATUS_PATH.map((step, i) => (
            <li key={step} className={reached > i ? "done" : undefined} aria-current={step === defect.status ? "step" : undefined}>
              {reached > i && <Icon name="check" />}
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

          <form className="composer" noValidate onSubmit={(e) => void onSubmit(e)}>
            {failed && (
              <div className="alert alert-danger" role="alert">
                <Icon name="alert" />
                <div>The comment could not be posted. Try again; your text is kept.</div>
              </div>
            )}
            <div className="field">
              <label className="field-label" htmlFor="comment-text">
                Add a comment
              </label>
              <textarea
                ref={box}
                className={`textarea${error ? " is-invalid" : ""}`}
                id="comment-text"
                rows={3}
                value={text}
                aria-describedby="comment-err comment-hint"
                aria-invalid={error ? true : undefined}
                onChange={(e) => {
                  setText(e.target.value);
                  if (!isBlank(e.target.value)) setError(null);
                }}
              />
              <span className="field-hint" id="comment-hint">
                Posting as {viewerName}. Visible to every team that owns this product.
              </span>
              <span className="field-error" id="comment-err" role="alert" hidden={!error}>
                {error}
              </span>
            </div>
            <div className="btn-row">
              <button type="submit" className="btn btn-primary" disabled={posting}>
                {posting ? "Posting…" : "Post comment"}
              </button>
            </div>
            {defect.status === "Closed" && (
              <div className="note">
                <div className="alert alert-info">
                  <Icon name="info" />
                  <div>This defect is Closed. You can still comment on it.</div>
                </div>
              </div>
            )}
            <p className="visually-hidden" role="status" aria-live="polite">
              {announcement}
            </p>
          </form>
        </section>

        <div className="stack">
          <section className="card" aria-labelledby="h-details">
            <h2 className="card-title" id="h-details">
              Details
            </h2>
            <Facts defect={defect} />
          </section>
        </div>
      </div>

      {toast && (
        <div className="toast is-open" role="status">
          Comment posted on {defect.number}
        </div>
      )}
    </>
  );
}

export function DefectRecordPage({ id }: { id: string }) {
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    setLoad({ state: "loading" });
    getDefect(id)
      .then((record) => setLoad({ state: "ready", record }))
      .catch((err) => setLoad({ state: err instanceof DefectLoadError && err.code === "not_available" ? "denied" : "failed" }));
  }, [id, attempt]);

  return (
    <RecordsLayout>
      {load.state === "loading" && (
        <div aria-busy="true">
          <div className="record-head">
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
        </div>
      )}
      {load.state === "failed" && (
        <div className="empty-state">
          <Icon name="alert" />
          <h2 className="card-title">Defect could not be loaded</h2>
          <p role="alert">
            The record service did not respond, so the comments are not shown. Try again; nothing you typed was posted.
          </p>
          <button type="button" className="btn btn-secondary" onClick={() => setAttempt((n) => n + 1)}>
            Try again
          </button>
        </div>
      )}
      {load.state === "denied" && (
        <div className="empty-state">
          <Icon name="alert" />
          <h2 className="card-title">This defect is not available to your team</h2>
          <p role="alert">
            The record and its comments are not shown to your team. Ask the owning team or an admin for access.
          </p>
          <a className="btn btn-secondary" href="/employees">
            Back to Records
          </a>
        </div>
      )}
      {load.state === "ready" && <Loaded record={load.record} />}
    </RecordsLayout>
  );
}
