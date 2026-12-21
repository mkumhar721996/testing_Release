import { useEffect, useRef, useState } from "react";
import type { Role } from "../auth/authClient";
import { RecordsLayout } from "../employees/RecordsLayout";
import { DefectForm } from "./DefectForm";
import { DefectsList } from "./DefectsList";

const TOAST_MS = 4000;
const REPORTERS: Role[] = ["employee", "manager", "hr_admin"];

export function DefectsPage({ role }: { role: Role }) {
  const [view, setView] = useState<"list" | "form">("list");
  const [toast, setToast] = useState(false);
  const toastTimer = useRef<number>();

  useEffect(() => () => window.clearTimeout(toastTimer.current), []);

  function onSubmitted() {
    setView("list");
    setToast(true);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(false), TOAST_MS);
  }

  return (
    <RecordsLayout>
      <div className="page-head">
        <h1>Defects</h1>
        {view === "list" && REPORTERS.includes(role) && (
          <button type="button" className="btn btn-primary" onClick={() => setView("form")}>
            Report defect
          </button>
        )}
      </div>
      {view === "form" ? <DefectForm onSubmitted={onSubmitted} onCancel={() => setView("list")} /> : <DefectsList />}
      {toast && (
        <div className="toast is-open" role="status">
          Defect reported
        </div>
      )}
    </RecordsLayout>
  );
}
