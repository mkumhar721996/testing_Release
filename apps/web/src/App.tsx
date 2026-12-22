import { AuthProvider, useAuth } from "./auth/AuthProvider";
import { ActivatePage } from "./auth/ActivatePage";
import { ForgotPasswordPage } from "./auth/ForgotPasswordPage";
import { ResetPasswordPage } from "./auth/ResetPasswordPage";
import { SignInPage } from "./auth/SignInPage";
import { DirectReportsPage } from "./employees/DirectReportsPage";
import { EmployeeCreatePage } from "./employees/EmployeeCreatePage";
import { EmployeeRecordPage } from "./employees/EmployeeRecordPage";
import { EmployeesPage } from "./employees/EmployeesPage";
import { MyRecordPage } from "./employees/MyRecordPage";
import { ExpensesPage } from "./expenses/ExpensesPage";
import { Navigation } from "./nav/Navigation";
import { ShoppingPage } from "./shop/ShoppingPage";

function Shell() {
  const { user, loading, signOut } = useAuth();
  if (loading) return null;
  if (!user) return <SignInPage />;
  const path = window.location.pathname;
  if (path === "/shop") return <ShoppingPage />;
  if (path === "/employees") return <EmployeesPage />;
  if (path === "/direct-reports") return <DirectReportsPage />;
  if (path === "/expenses") return <ExpensesPage />;
  if (path === "/employees/new") return <EmployeeCreatePage />;
  const recordId = path.match(/^\/employees\/([^/]+)$/)?.[1];
  // "me" is matched before any id, so it is never fetched as a record id.
  if (recordId === "me") return <MyRecordPage />;
  if (recordId && user.role === "employee") return <MyRecordPage recordId={recordId} />;
  if (recordId) return <EmployeeRecordPage id={recordId} role={user.role} />;
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-slate-50">
      <h1 className="text-2xl font-semibold text-slate-900">Web App</h1>
      <Navigation role={user.role} />
      <p className="text-slate-700">Signed in as {user.email}</p>
      <a href="/shop" className="text-slate-900 underline">
        Shop
      </a>
      {user.role === "employee" && (
        <a href="/employees/me" className="text-slate-900 underline">
          My record
        </a>
      )}
      <button onClick={signOut} className="rounded bg-slate-900 px-4 py-2 text-white">
        Sign out
      </button>
    </main>
  );
}

function App() {
  if (window.location.pathname === "/activate") {
    const token = new URLSearchParams(window.location.search).get("token") ?? "";
    return <ActivatePage token={token} />;
  }
  if (window.location.pathname === "/reset-password") {
    const token = new URLSearchParams(window.location.search).get("token") ?? "";
    return <ResetPasswordPage token={token} />;
  }
  if (window.location.pathname === "/forgot-password") return <ForgotPasswordPage />;
  return (
    <AuthProvider>
      <Shell />
    </AuthProvider>
  );
}

export default App;
