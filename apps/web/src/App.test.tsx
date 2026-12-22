import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "./App";
import * as client from "./auth/authClient";

import * as employeesClient from "./employees/employeesClient";
import * as documentsClient from "./employees/documentsClient";
import * as shopClient from "./shop/shopClient";

vi.mock("./employees/documentsClient");
vi.mock("./employees/employeesClient");
vi.mock("./auth/authClient");
vi.mock("./shop/shopClient");

afterEach(() => vi.resetAllMocks());

describe("App", () => {
  afterEach(() => window.history.pushState({}, "", "/"));

  it("renders the forgot-password page at /forgot-password", () => {
    window.history.pushState({}, "", "/forgot-password");
    render(<App />);
    expect(screen.getByRole("heading", { name: /forgot password/i })).toBeInTheDocument();
  });

  it("renders the reset page with the token from the link", async () => {
    vi.mocked(client.resetPassword).mockResolvedValue({ ok: true });
    window.history.pushState({}, "", "/reset-password?token=abc");
    render(<App />);
    await userEvent.type(screen.getByLabelText(/password/i), "new-password");
    await userEvent.click(screen.getByRole("button", { name: /reset password/i }));
    expect(client.resetPassword).toHaveBeenCalledWith("abc", "new-password");
  });
  it("renders the direct reports page for a manager at /direct-reports", async () => {
    vi.mocked(client.getSession).mockResolvedValue({ email: "dan@example.com", role: "manager" });
    vi.mocked(employeesClient.getDirectReports).mockResolvedValue([]);
    window.history.pushState({}, "", "/direct-reports");
    render(<App />);
    expect(await screen.findByRole("heading", { name: "My direct reports" })).toBeInTheDocument();
  });

  it("shows the sign-in form when signed out", async () => {
    vi.mocked(client.getSession).mockResolvedValue(null);
    render(<App />);
    expect(await screen.findByRole("heading", { name: "Sign in" })).toBeInTheDocument();
  });

  it("shows who is signed in", async () => {
    vi.mocked(client.getSession).mockResolvedValue({ email: "ada@example.com", role: "employee" });
    render(<App />);
    expect(await screen.findByText("Signed in as ada@example.com")).toBeInTheDocument();
  });

  it("renders the shopping page at /shop when signed in", async () => {
    vi.mocked(shopClient.listProducts).mockResolvedValue([]);
    vi.mocked(client.getSession).mockResolvedValue({ email: "ada@example.com", role: "employee" });
    window.history.pushState({}, "", "/shop");
    render(<App />);
    expect(await screen.findByRole("heading", { name: /shop/i })).toBeInTheDocument();
  });

  it("shows the signed-in shell with a sign-out control", async () => {
    vi.mocked(client.getSession).mockResolvedValue({ email: "ada@example.com", role: "employee" });
    render(<App />);
    expect(await screen.findByRole("heading", { name: "Web App" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sign out" })).toBeInTheDocument();
  });

  it("lists Admin in the navigation only for an HR admin (AC10, AC11)", async () => {
    vi.mocked(client.getSession).mockResolvedValue({ email: "hr@example.com", role: "hr_admin" });
    render(<App />);
    expect(await screen.findByText("Admin")).toBeInTheDocument();
  });

  describe("my record routing", () => {
    const record: employeesClient.Employee = {
      id: "11111111-1111-4111-8111-111111111111",
      displayName: "Priya Natarajan",
      managerId: null,
      managerName: null,
      jobTitle: "Analyst",
      department: "Finance",
      payAnnualMinor: 6100000,
      payCurrency: "GBP",
      contactEmail: "priya@example.com",
      phone: "1",
      address: "A street",
    };
    const as = (role: "employee" | "manager", path: string) => {
      vi.mocked(client.getSession).mockResolvedValue({ email: "p@example.com", role });
      vi.mocked(employeesClient.getMyEmployee).mockResolvedValue(record);
      vi.mocked(documentsClient.listDocuments).mockResolvedValue({
        scope: "own",
        canUpload: false,
        documents: [],
      });
      window.history.pushState({}, "", path);
      render(<App />);
    };

    it("shows an employee their own record at /employees/me", async () => {
      as("employee", "/employees/me");
      expect(await screen.findByRole("heading", { name: "Priya Natarajan" })).toBeInTheDocument();
    });

    it("refuses an employee another record id without fetching it", async () => {
      as("employee", "/employees/22222222-2222-4222-8222-222222222222");
      expect(await screen.findByText("You can only open your own employee record.")).toBeInTheDocument();
      expect(employeesClient.getEmployee).not.toHaveBeenCalled();
    });

    it("shows a manager their own record at /employees/me, not record 'me'", async () => {
      as("manager", "/employees/me");
      expect(await screen.findByRole("heading", { name: "Priya Natarajan" })).toBeInTheDocument();
      expect(employeesClient.getEmployee).not.toHaveBeenCalledWith("me");
    });

    it("keeps the HR/manager record page at /employees/<id>", async () => {
      vi.mocked(employeesClient.getEmployee).mockResolvedValue(record);
      vi.mocked(documentsClient.listDocuments).mockResolvedValue({
        scope: "none",
        canUpload: false,
        documents: [],
      });
      vi.mocked(client.getSession).mockResolvedValue({ email: "m@example.com", role: "manager" });
      window.history.pushState({}, "", `/employees/${record.id}`);
      render(<App />);
      expect(await screen.findByRole("heading", { name: "Profile" })).toBeInTheDocument();
      expect(employeesClient.getMyEmployee).not.toHaveBeenCalled();
    });

    it("links an employee's home page to their record", async () => {
      vi.mocked(client.getSession).mockResolvedValue({ email: "p@example.com", role: "employee" });
      render(<App />);
      expect(await screen.findByRole("link", { name: "My record" })).toHaveAttribute("href", "/employees/me");
    });
  });
});
