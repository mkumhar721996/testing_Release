import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MyRecordPage } from "./MyRecordPage";
import * as client from "./employeesClient";
import * as documents from "./documentsClient";

vi.mock("./employeesClient");
vi.mock("./navigate");
vi.mock("./documentsClient");

const me: client.Employee = {
  id: "e1",
  displayName: "Priya Natarajan",
  managerId: "m1",
  managerName: "Daniel Okafor",
  jobTitle: "Senior Analyst",
  department: "Finance",
  payAnnualMinor: 6100000,
  payCurrency: "GBP",
  contactEmail: "priya.natarajan@example.com",
  phone: "+44 7700 900142",
  address: "14 Alder Court, Leeds LS6 2QT",
};

const doc = (n: number) => ({
  id: `d${n}`,
  category: "Contract" as const,
  fileName: `file-${n}.pdf`,
  contentType: "application/pdf",
  sizeBytes: 2048,
  uploadedByName: "Helen Marsh",
  createdAt: "2024-08-02T10:00:00Z",
});

beforeEach(() => {
  vi.mocked(client.getMyEmployee).mockResolvedValue(me);
  vi.mocked(documents.listDocuments).mockResolvedValue({
    scope: "own",
    canUpload: false,
    documents: [doc(1), doc(2), doc(3)],
  });
});
afterEach(() => vi.resetAllMocks());

const openEdit = async () => {
  await userEvent.click(await screen.findByRole("button", { name: /edit contact details/i }));
};

describe("MyRecordPage", () => {
  it("shows the pay on the own record (AC1)", async () => {
    render(<MyRecordPage />);
    expect(await screen.findByText("£61,000")).toBeInTheDocument();
  });

  it("lists every document on the own record (AC2)", async () => {
    render(<MyRecordPage />);
    const list = await screen.findByRole("list", { name: "Your documents" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(3);
    for (const n of [1, 2, 3]) expect(screen.getByText(`file-${n}.pdf`)).toBeInTheDocument();
    expect(documents.listDocuments).toHaveBeenCalledWith("e1");
  });

  it("shows the empty state when there are no documents (AC2)", async () => {
    vi.mocked(documents.listDocuments).mockResolvedValue({ scope: "own", canUpload: false, documents: [] });
    render(<MyRecordPage />);
    expect(await screen.findByText("No documents on this record yet.")).toBeInTheDocument();
  });

  it("saves a changed phone and shows it (AC3)", async () => {
    vi.mocked(client.updateMyContact).mockResolvedValue({
      ok: true,
      employee: { ...me, phone: "+44 7700 900188" },
    });
    render(<MyRecordPage />);
    await openEdit();
    const phone = screen.getByLabelText("Phone");
    await userEvent.clear(phone);
    await userEvent.type(phone, "+44 7700 900188");
    await userEvent.click(screen.getByRole("button", { name: "Save contact details" }));
    expect(await screen.findByText("+44 7700 900188")).toBeInTheDocument();
    expect(screen.getByText(/Contact details saved/)).toBeInTheDocument();
    expect(client.updateMyContact).toHaveBeenCalledWith({
      contactEmail: "priya.natarajan@example.com",
      phone: "+44 7700 900188",
      address: "14 Alder Court, Leeds LS6 2QT",
    });
  });

  it("shows job, manager and pay as read-only text (AC4)", async () => {
    render(<MyRecordPage />);
    expect(await screen.findByText("Senior Analyst")).toBeInTheDocument();
    for (const label of ["Job title", "Department", "Manager", "Pay"]) {
      expect(screen.queryByLabelText(label)).not.toBeInTheDocument();
    }
    expect(screen.getByText("Finance")).toBeInTheDocument();
    expect(screen.getByText("Daniel Okafor")).toBeInTheDocument();
    expect(screen.getByText("Managed by HR")).toBeInTheDocument();
  });

  it("offers only the three contact inputs when editing (AC5)", async () => {
    render(<MyRecordPage />);
    await openEdit();
    expect(screen.getAllByRole("textbox")).toHaveLength(3);
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
    expect(screen.queryByRole("spinbutton")).not.toBeInTheDocument();
  });

  it("refuses another employee's record without fetching it (AC6)", async () => {
    render(<MyRecordPage recordId="someone-else" />);
    expect(await screen.findByText("You can only open your own employee record.")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Record not available" })).toBeInTheDocument();
    expect(client.getEmployee).not.toHaveBeenCalled();
    expect(screen.queryByText("Priya Natarajan")).not.toBeInTheDocument();
  });

  it("opens the own record by its own id", async () => {
    render(<MyRecordPage recordId="e1" />);
    expect(await screen.findByText("£61,000")).toBeInTheDocument();
  });

  it("shows every field and never the HR-only notes (AC7, AC8)", async () => {
    vi.mocked(client.getMyEmployee).mockResolvedValue({
      ...me,
      hrNotes: "Performance plan",
    } as client.Employee);
    render(<MyRecordPage />);
    expect(await screen.findByRole("heading", { name: "Priya Natarajan" })).toBeInTheDocument();
    for (const text of [
      "Senior Analyst",
      "Finance",
      "Daniel Okafor",
      "£61,000",
      "priya.natarajan@example.com",
      "+44 7700 900142",
      "14 Alder Court, Leeds LS6 2QT",
    ]) {
      expect(screen.getByText(text)).toBeInTheDocument();
    }
    expect(screen.queryByText("Performance plan")).not.toBeInTheDocument();
  });

  it("refuses a malformed email, names the problem and keeps the old value (AC9, AC10, AC11)", async () => {
    render(<MyRecordPage />);
    await openEdit();
    const email = screen.getByLabelText("Contact email");
    await userEvent.clear(email);
    await userEvent.type(email, "priya.natarajan@example");
    await userEvent.click(screen.getByRole("button", { name: "Save contact details" }));
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(
      '"priya.natarajan@example" is not a valid email address. Enter an address like name@example.com.',
    );
    expect(email).toHaveAttribute("aria-invalid", "true");
    expect(email.getAttribute("aria-describedby")).toBe(alert.id);
    expect(client.updateMyContact).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByText("priya.natarajan@example.com")).toBeInTheDocument();
    expect(screen.queryByText("priya.natarajan@example")).not.toBeInTheDocument();
  });

  it("maps a server refusal of the email to the same field error (AC9, AC10)", async () => {
    vi.mocked(client.updateMyContact).mockResolvedValue({
      ok: false,
      code: "contact_email_invalid",
      message: "no",
    });
    render(<MyRecordPage />);
    await openEdit();
    await userEvent.click(screen.getByRole("button", { name: "Save contact details" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/is not a valid email address/);
  });

  it("refuses a cleared phone and keeps the saved one (AC12)", async () => {
    render(<MyRecordPage />);
    await openEdit();
    await userEvent.clear(screen.getByLabelText("Phone"));
    await userEvent.click(screen.getByRole("button", { name: "Save contact details" }));
    expect(await screen.findByText(/Phone is empty/)).toBeInTheDocument();
    expect(client.updateMyContact).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByText("+44 7700 900142")).toBeInTheDocument();
  });

  it("refuses a cleared address (AC12)", async () => {
    render(<MyRecordPage />);
    await openEdit();
    await userEvent.clear(screen.getByLabelText("Home address"));
    await userEvent.click(screen.getByRole("button", { name: "Save contact details" }));
    expect(await screen.findByText(/Home address is empty/)).toBeInTheDocument();
  });

  it("shows a loading skeleton, then an error with Try again", async () => {
    vi.mocked(client.getMyEmployee).mockRejectedValueOnce(new Error("x"));
    render(<MyRecordPage />);
    expect(document.querySelector("[aria-busy='true']")).not.toBeNull();
    expect(await screen.findByRole("alert")).toHaveTextContent(/could not be loaded/);
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("£61,000")).toBeInTheDocument();
  });
});
