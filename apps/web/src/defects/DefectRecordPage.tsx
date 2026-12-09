import { useEffect, useRef, useState, type FormEvent } from "react";
import { Icon } from "../employees/Icon";
import { RecordsLayout } from "../employees/RecordsLayout";
import { STATUS_PATH, formatWhen, initials, isBlank } from "./defectRules";
import { getDefect, postComment, type Comment, type DefectRecord } from "./defectsClient";

const TOAST_MS = 4000;
const statusClass = (status: string) => `s-${status.toLowerCase().replace(/\s+/g, "")}`;

type Load = { kind: "loading" } | { kind: "error" } | { kind: "denied" } | { kind: "ready"; record: DefectRecord };

function Loading() {
  return (
    <div aria-busy="true">
      <div className="record-head">
        <div className="skeleton skel-line" style={{ width: "60%" }} />
        <div className="skeleton skel-line" style={{ width: "90%" }} />
      </div>
      <div className="body-grid">
        <div className="card">
          <div className="skeleton skel-line" style={{ width: "30%" }} />
          <div className="skeleton skel-line" />
          <div className="skeleton skel-line" style={{ width: "70%" }} />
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
  );
}

function Header({ record }: { record: DefectRecord }) {
  const at = STATUS_PATH.indexOf(record.status as (typeof STATUS_PATH)[number]);
  return (
    <header className="record-head">
      <p className="crumbs">
        Records / Defects / <span className="mono">{record.key}</span>
      </p>
      <div className="cluster" style={{ justifyContent: "space-between", alignItems: "flex-start" }}>
        <h1 className="record-title">
          <span className="mono">{record.key}</span> {record.title}
        </h1>
        <div className="cluster">
          <span className="muted">Status</span>
          <span className={`badge s-badge ${statusClass(record.status)}`}>{record.status}</span>
        </div>
      </div>
      <ol className="path" aria-label="Status path">
        {STATUS_PATH.map((step, i) => (
          <li key={step} className={i < at ? "done" : undefined} aria-current={i === at ? "step" : undefined}>
            {i < at && <Icon name="check" />}
            {step}
          </li>
        ))}
      </ol>
    </header>
  );
}

function Details({ record }: { record: DefectRecord }) {
  const facts: [string, string][] = [
    ["Product", record.product],
    ["Severity", record.severity],
    ["Component", record.component],
    ["Reporter", record.reporter],
    ["Owner", record.owner ?? "Unassigned"],
    ["Created", formatWhen(record.created)],
    ["Environment", record.environment ?? "Not recorded"],
  ];
  return (
    <section className="card" aria-labelledby="h-details">
      <h2 className="card-title" id="h-details">
        Details
      </h2>
      <dl className="facts">
        {facts.map(([term, value]) => (
          <div key={term} className="fact">
            <dt>{term}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function CommentsCard({ record }: { record: DefectRecord }) {
  const [comments, setComments] = useState<Comment[]>(record.comments);
  const [text, setText] = useState("");
  const [blank, setBlank] = useState(false);
  const [failed, setFailed] = useState(false);
  const [posting, setPosting] = useState(false);
  const [toast, setToast] = useState(false);
  const box = useRef<HTMLTextAreaElement>(null);
  const toastTimer = useRef<number>();

  useEffect(() => () => window.clearTimeout(toastTimer.current), []);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setFailed(false);
    if (isBlank(text)) {
      setBlank(true);
      box.current?.focus();
      return;
    }
    setBlank(false);
    setPosting(true);
    const result = await postComment(record.id, text);
    setPosting(false);
    if (!result.ok) {
      setFailed(true);
      return;
    }
    setComments((list) => [...list, result.comment]);
    setText("");
    setToast(true);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(false), TOAST_MS);
  }

  return (
    <section className="card" aria-labelledby="h-comments">
      <h2 className="card-title" id="h-comments">
        Comments <span className="muted">({comments.length})</span>
      </h2>
      {comments.length > 0 ? (
        <ul className="comments" aria-label="Comments on this defect">
          {comments.map((c) => (
            <li key={c.id} className="comment">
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

      <form className="composer" noValidate onSubmit={submit}>
        <div className="field">
          <label className="field-label" htmlFor="comment-text">
            Add a comment
          </label>
          <textarea
            ref={box}
            id="comment-text"
            className={`textarea${blank ? " is-invalid" : ""}`}
            rows={3}
            value={text}
            aria-invalid={blank}
            aria-describedby={blank ? "comment-err comment-hint" : "comment-hint"}
            onChange={(e) => setText(e.target.value)}
          />
          <span className="field-hint" id="comment-hint">
            Visible to every team that owns this product.
          </span>
          {blank && (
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
        {record.status === "Closed" && (
          <div className="note">
            <div className="alert alert-info">
              <Icon name="info" />
              <div>This defect is Closed. You can still comment on it.</div>
            </div>
          </div>
        )}
        <p className="visually-hidden" role="status" aria-live="polite">
          {toast ? `Comment posted on ${record.key}` : ""}
        </p>
      </form>
      {toast && (
        <div className="toast is-open" role="status">
          Comment posted on {record.key}
        </div>
      )}
    </section>
  );
}

export function DefectRecordPage({ id }: { id: string }) {
  const [state, setState] = useState<Load>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    setState({ kind: "loading" });
    getDefect(id).then((r) => {
      if (!live) return;
      if (r.ok) setState({ kind: "ready", record: r.record });
      else setState({ kind: r.code === "not_available" ? "denied" : "error" });
    });
    return () => {
      live = false;
    };
  }, [id, attempt]);

  return (
    <RecordsLayout>
      {state.kind === "loading" && <Loading />}
      {state.kind === "denied" && (
        <div className="empty-state">
          <Icon name="alert" />
          <h2 className="card-title">This defect is not available to your team</h2>
          <p>Ask the team that owns its product for access.</p>
        </div>
      )}
      {state.kind === "error" && (
        <div className="empty-state">
          <Icon name="alert" />
          <h2 className="card-title">Defect could not be loaded</h2>
          <p role="alert">The record service did not respond, so the comments are not shown. Try again.</p>
          <button type="button" className="btn btn-secondary" onClick={() => setAttempt((n) => n + 1)}>
            Try again
          </button>
        </div>
      )}
      {state.kind === "ready" && (
        <>
          <Header record={state.record} />
          <div className="body-grid">
            <CommentsCard key={state.record.id} record={state.record} />
            <div className="stack">
              <Details record={state.record} />
            </div>
          </div>
        </>
      )}
    </RecordsLayout>
  );
}
