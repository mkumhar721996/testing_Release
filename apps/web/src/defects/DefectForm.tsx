import { useRef, useState } from "react";
import { Icon } from "../employees/Icon";
import { ACCEPT, SEVERITIES, addAttachments, validateRequired, type RequiredErrors } from "./defectRules";
import { reportDefect, type DefectValues } from "./defectsClient";

const EMPTY: DefectValues = { title: "", description: "", steps: "", severity: "" };

export function DefectForm({ onSubmitted, onCancel }: { onSubmitted: () => void; onCancel: () => void }) {
  const [values, setValues] = useState<DefectValues>(EMPTY);
  const [errors, setErrors] = useState<RequiredErrors>({});
  const [files, setFiles] = useState<File[]>([]);
  const [rejected, setRejected] = useState<string[]>([]);
  const [failed, setFailed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [drag, setDrag] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  function setField(key: keyof DefectValues, value: string) {
    setValues((v) => ({ ...v, [key]: value }));
    if (key !== "steps") setErrors((e) => ({ ...e, [key]: undefined }));
  }

  function onFiles(list: FileList | File[] | null) {
    if (!list || list.length === 0) return;
    const result = addAttachments(files, Array.from(list));
    setFiles(result.files);
    setRejected(result.rejected.map((r) => r.message));
  }

  async function onSubmit() {
    setFailed(false);
    const found = validateRequired(values);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    setSubmitting(true);
    let ok = false;
    try {
      ok = (await reportDefect(values, files)).ok;
    } catch {
      ok = false;
    }
    setSubmitting(false);
    if (ok) onSubmitted();
    else setFailed(true);
  }

  const invalid = (key: keyof RequiredErrors) => (errors[key] ? { "aria-invalid": true } : {});

  return (
    <form
      noValidate
      className="form-col"
      onSubmit={(e) => {
        e.preventDefault();
        void onSubmit();
      }}
    >
      <h2>Report defect</h2>
      {failed && (
        <div className="alert alert-danger" role="alert">
          <Icon name="alert" />
          <div>The defect could not be submitted. Check the fields and try again.</div>
        </div>
      )}
      <div className="field">
        <label className="field-label" htmlFor="defect-title">
          Title
        </label>
        <input
          className={`input${errors.title ? " is-invalid" : ""}`}
          id="defect-title"
          autoComplete="off"
          value={values.title}
          aria-describedby="defect-title-msg"
          {...invalid("title")}
          onChange={(e) => setField("title", e.target.value)}
        />
        <div className="field-error" id="defect-title-msg" role="alert" hidden={!errors.title}>
          {errors.title}
        </div>
      </div>
      <div className="field">
        <label className="field-label" htmlFor="defect-description">
          Description
        </label>
        <textarea
          className={`textarea${errors.description ? " is-invalid" : ""}`}
          id="defect-description"
          rows={4}
          value={values.description}
          aria-describedby="defect-description-msg"
          {...invalid("description")}
          onChange={(e) => setField("description", e.target.value)}
        />
        <div className="field-error" id="defect-description-msg" role="alert" hidden={!errors.description}>
          {errors.description}
        </div>
      </div>
      <div className="field">
        <label className="field-label" htmlFor="defect-steps">
          Steps to reproduce
        </label>
        <textarea
          className="textarea"
          id="defect-steps"
          rows={3}
          value={values.steps}
          onChange={(e) => setField("steps", e.target.value)}
        />
      </div>
      <div className="field">
        <label className="field-label" htmlFor="defect-severity">
          Severity
        </label>
        <select
          className={`select${errors.severity ? " is-invalid" : ""}`}
          id="defect-severity"
          value={values.severity}
          aria-describedby="defect-severity-msg"
          {...invalid("severity")}
          onChange={(e) => setField("severity", e.target.value)}
        >
          <option value="">Select severity</option>
          {SEVERITIES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <div className="field-error" id="defect-severity-msg" role="alert" hidden={!errors.severity}>
          {errors.severity}
        </div>
      </div>
      <fieldset className="field">
        <legend className="field-label">Attachments</legend>
        <div
          className={`dropzone${drag ? " is-drag" : ""}`}
          onDragOver={(e) => {
            e.preventDefault();
            setDrag(true);
          }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDrag(false);
            onFiles(e.dataTransfer.files);
          }}
        >
          <p className="muted">Drop files here, or choose them. Up to 5 files, 10 MB each.</p>
          <input
            ref={fileInput}
            type="file"
            multiple
            hidden
            aria-label="Attachment files"
            accept={ACCEPT}
            onChange={(e) => {
              onFiles(e.target.files);
              e.target.value = "";
            }}
          />
          <button type="button" className="btn btn-secondary" onClick={() => fileInput.current?.click()}>
            <Icon name="image" /> Choose files
          </button>
        </div>
        {rejected.length > 0 && (
          <div className="alert alert-danger" role="alert">
            <Icon name="alert" />
            <ul>
              {rejected.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
          </div>
        )}
        {files.length > 0 && (
          <ul className="files" aria-label="Attached files">
            {files.map((f, i) => (
              <li key={`${f.name}-${i}`}>
                <span>{f.name}</span>
                <button
                  type="button"
                  className="btn btn-icon btn-ghost"
                  aria-label={`Remove ${f.name}`}
                  onClick={() => setFiles((list) => list.filter((_, j) => j !== i))}
                >
                  <Icon name="x" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </fieldset>
      <div className="form-actions">
        <button type="button" className="btn btn-secondary" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting ? "Submitting…" : "Submit defect"}
        </button>
      </div>
    </form>
  );
}
