import { useCallback, useEffect, useState } from "react";
import { Icon } from "./Icon";
import { RecordDocuments } from "./RecordDocuments";
import { RecordsLayout } from "./RecordsLayout";
import { formatPay } from "./formatPay";
import { navigate } from "./navigate";
import { getMyEmployee, updateMyContact, type ContactInput, type Employee } from "./employeesClient";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const dash = (v: string | null | undefined) => v || "—";

type Field = keyof ContactInput;
type Errors = Partial<Record<Field, string>>;
type Load = { kind: "loading" } | { kind: "error" } | { kind: "ready"; employee: Employee };

const FIELDS: { id: Field; label: string; type: string; empty: string }[] = [
  {
    id: "contactEmail",
    label: "Contact email",
    type: "email",
    empty: "Contact email is empty. Enter an email address to save your contact details.",
  },
  {
    id: "phone",
    label: "Phone",
    type: "tel",
    empty: "Phone is empty. Enter a phone number to save your contact details.",
  },
  {
    id: "address",
    label: "Home address",
    type: "text",
    empty: "Home address is empty. Enter an address to save your contact details.",
  },
];

const invalidEmail = (value: string) =>
  `"${value}" is not a valid email address. Enter an address like name@example.com.`;

function validate(values: ContactInput): Errors {
  const errors: Errors = {};
  for (const field of FIELDS) {
    const value = values[field.id].trim();
    if (!value) errors[field.id] = field.empty;
  }
  if (!errors.contactEmail && !EMAIL.test(values.contactEmail.trim())) {
    errors.contactEmail = invalidEmail(values.contactEmail.trim());
  }
  return errors;
}

function serverErrors(code: string, values: ContactInput): Errors | null {
  const byField = (id: Field) => FIELDS.find((f) => f.id === id)?.empty;
  if (code === "contact_email_invalid") {
    return {
      contactEmail: values.contactEmail.trim() ? invalidEmail(values.contactEmail.trim()) : byField("contactEmail"),
    };
  }
  if (code === "contact_email_taken") {
    return { contactEmail: "Another employee already uses this email address. Enter a different address." };
  }
  if (code === "phone_invalid") return { phone: byField("phone") };
  if (code === "address_invalid") return { address: byField("address") };
  return null;
}

/** The signed-in employee's own record: everything read-only except contact details. */
export function MyRecordPage({ recordId }: { recordId?: string }) {
  const [load, setLoad] = useState<Load>({ kind: "loading" });
  const [editing, setEditing] = useState(false);
  const [values, setValues] = useState<ContactInput | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [saved, setSaved] = useState(false);
  const [failed, setFailed] = useState(false);

  const fetchRecord = useCallback(() => {
    setLoad({ kind: "loading" });
    getMyEmployee().then(
      (employee) => setLoad({ kind: "ready", employee }),
      () => setLoad({ kind: "error" }),
    );
  }, []);

  useEffect(fetchRecord, [fetchRecord]);

  if (load.kind !== "ready") {
    return (
      <RecordsLayout recordsHref="/employees/me">
        {load.kind === "error" ? (
          <>
            <div className="alert alert-danger" role="alert">
              <Icon name="alert" />
              <div>Your record could not be loaded, so nothing is shown. Check your connection and try again.</div>
            </div>
            <button type="button" className="btn btn-secondary" onClick={fetchRecord}>
              Try again
            </button>
          </>
        ) : (
          <div aria-busy="true">
            <div className="skeleton" style={{ height: "var(--space-4)", width: "40%" }} />
            <div className="skeleton" style={{ height: "var(--space-3)", width: "60%", marginTop: "var(--space-2)" }} />
          </div>
        )}
      </RecordsLayout>
    );
  }

  const employee = load.employee;

  if (recordId && recordId !== "me" && recordId !== employee.id) {
    return (
      <RecordsLayout recordsHref="/employees/me">
        <section className="card" aria-labelledby="other-h">
          <div className="card-head">
            <h2 id="other-h">Record not available</h2>
          </div>
          <div className="empty-state">
            <Icon name="user" />
            <p role="status">You can only open your own employee record.</p>
            <p className="muted">Ask HR if you need something from another record.</p>
            <button type="button" className="btn btn-secondary" onClick={() => navigate("/employees/me")}>
              Go to my record
            </button>
          </div>
        </section>
      </RecordsLayout>
    );
  }

  const startEdit = () => {
    setValues({
      contactEmail: employee.contactEmail ?? "",
      phone: employee.phone ?? "",
      address: employee.address ?? "",
    });
    setErrors({});
    setFailed(false);
    setSaved(false);
    setEditing(true);
  };

  const cancel = () => {
    setEditing(false);
    setErrors({});
    setFailed(false);
  };

  async function onSave() {
    if (!values) return;
    const found = validate(values);
    setFailed(false);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    const result = await updateMyContact({
      contactEmail: values.contactEmail.trim(),
      phone: values.phone.trim(),
      address: values.address.trim(),
    });
    if (result.ok) {
      setLoad({ kind: "ready", employee: result.employee });
      setEditing(false);
      setSaved(true);
      return;
    }
    const mapped = serverErrors(result.code, values);
    if (mapped) setErrors(mapped);
    else setFailed(true);
  }

  const facts = (rows: [string, string][]) => (
    <dl className="facts">
      {rows.map(([label, value]) => (
        <div key={label} style={{ display: "contents" }}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );

  return (
    <RecordsLayout recordsHref="/employees/me">
      <div className="page-head">
        <div>
          <p className="muted">My record</p>
          <h1>{employee.displayName}</h1>
          <p className="muted sub">
            {[employee.jobTitle, employee.department].filter(Boolean).join(", ")}
          </p>
        </div>
      </div>
      <div className="stack-cards">
        {saved && !editing && (
          <div className="alert alert-success" role="status">
            <Icon name="check" />
            <div>Contact details saved. Your record now shows the new values.</div>
          </div>
        )}
        {!editing && !saved && (
          <div className="alert alert-info" role="note">
            <Icon name="info" />
            <div>
              Signed in as {employee.displayName}. You can change your contact details. HR manages everything else on
              this record.
            </div>
          </div>
        )}
        <section className="card" aria-labelledby="job-h">
          <div className="card-head">
            <h2 id="job-h" className="card-title">
              Job and pay
            </h2>
            <span className="badge">Managed by HR</span>
          </div>
          {facts([
            ["Job title", dash(employee.jobTitle)],
            ["Department", dash(employee.department)],
            ["Manager", dash(employee.managerName)],
            ["Pay", formatPay(employee)],
          ])}
        </section>

        {editing && values ? (
          <section className="card" aria-labelledby="contact-h">
            <div className="card-head">
              <h2 id="contact-h" className="card-title">
                Edit contact details
              </h2>
            </div>
            <form
              noValidate
              aria-label="Edit contact details"
              onSubmit={(e) => {
                e.preventDefault();
                void onSave();
              }}
            >
              {failed && (
                <div className="alert alert-danger" role="alert">
                  <Icon name="alert" />
                  <div>Your contact details were not saved. Check your connection and try again.</div>
                </div>
              )}
              <div className="form-grid">
                {FIELDS.map((field) => {
                  const error = errors[field.id];
                  const inputId = `my-${field.id}`;
                  return (
                    <div className="field" key={field.id}>
                      <label htmlFor={inputId}>{field.label}</label>
                      <input
                        id={inputId}
                        className="input"
                        type={field.type}
                        value={values[field.id]}
                        aria-invalid={error ? true : undefined}
                        aria-describedby={error ? `${inputId}-error` : undefined}
                        onChange={(e) => setValues({ ...values, [field.id]: e.target.value })}
                      />
                      {error && (
                        <p className="field-error" id={`${inputId}-error`} role="alert">
                          <Icon name="alert" />
                          <span>{error}</span>
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
              <div className="actions">
                <button type="submit" className="btn btn-primary">
                  Save contact details
                </button>
                <button type="button" className="btn btn-ghost" onClick={cancel}>
                  Cancel
                </button>
              </div>
            </form>
          </section>
        ) : (
          <section className="card" aria-labelledby="contact-h">
            <div className="card-head">
              <h2 id="contact-h" className="card-title">
                Contact details
              </h2>
              <button type="button" className="btn btn-secondary" onClick={startEdit}>
                <Icon name="edit" />
                Edit contact details
              </button>
            </div>
            {facts([
              ["Contact email", dash(employee.contactEmail)],
              ["Phone", dash(employee.phone)],
              ["Home address", dash(employee.address)],
            ])}
          </section>
        )}

        <RecordDocuments employeeId={employee.id} role="employee" />
      </div>
    </RecordsLayout>
  );
}
