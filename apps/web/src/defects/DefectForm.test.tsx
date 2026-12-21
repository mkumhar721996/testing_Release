import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DefectForm } from "./DefectForm";
import * as client from "./defectsClient";

vi.mock("./defectsClient");

const user = () => userEvent.setup({ applyAccept: false });
const file = (name: string, size = 10) => new File([new Uint8Array(size)], name);

async function fillRequired(u: ReturnType<typeof user>) {
  await u.type(screen.getByLabelText(/^title/i), "Checkout total wrong");
  await u.type(screen.getByLabelText(/^description/i), "Discount ignored");
  await u.selectOptions(screen.getByLabelText(/^severity/i), "High");
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(client.reportDefect).mockResolvedValue({ ok: true });
});
afterEach(() => vi.resetAllMocks());

describe("DefectForm", () => {
  it("shows every field and both buttons (AC4)", () => {
    render(<DefectForm onSubmitted={vi.fn()} onCancel={vi.fn()} />);
    expect(screen.getByRole("heading", { name: "Report defect" })).toBeInTheDocument();
    expect(screen.getByLabelText(/^title/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/^description/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/steps to reproduce/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/^severity/i)).toBeInTheDocument();
    expect(screen.getByRole("group", { name: /attachments/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Submit defect" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeInTheDocument();
  });

  it("offers the four severities (AC5)", () => {
    render(<DefectForm onSubmitted={vi.fn()} onCancel={vi.fn()} />);
    const options = within(screen.getByLabelText(/^severity/i)).getAllByRole("option");
    expect(options.map((o) => o.textContent)).toEqual(["Select severity", "Critical", "High", "Medium", "Low"]);
  });

  it("has no project or release field (AC15)", () => {
    render(<DefectForm onSubmitted={vi.fn()} onCancel={vi.fn()} />);
    expect(screen.queryByLabelText(/project/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/release/i)).not.toBeInTheDocument();
  });

  it("submits once and reports success with no alert (AC1)", async () => {
    const onSubmitted = vi.fn();
    const u = user();
    render(<DefectForm onSubmitted={onSubmitted} onCancel={vi.fn()} />);
    await fillRequired(u);
    await u.click(screen.getByRole("button", { name: "Submit defect" }));
    expect(client.reportDefect).toHaveBeenCalledTimes(1);
    expect(onSubmitted).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("lists an attached file (AC6)", async () => {
    const u = user();
    render(<DefectForm onSubmitted={vi.fn()} onCancel={vi.fn()} />);
    await u.upload(screen.getByLabelText("Attachment files"), file("app.log"));
    expect(within(screen.getByRole("list", { name: "Attached files" })).getByText("app.log")).toBeInTheDocument();
  });

  it("names the reason a file was refused (AC12)", async () => {
    const u = user();
    render(<DefectForm onSubmitted={vi.fn()} onCancel={vi.fn()} />);
    const input = screen.getByLabelText("Attachment files");
    await u.upload(input, file("run.exe"));
    expect(screen.getByRole("alert")).toHaveTextContent(/unsupported file type/i);
    await u.upload(input, file("big.png", 1_048_577));
    expect(screen.getByRole("alert")).toHaveTextContent(/over the 10 MB limit/i);
    await u.upload(input, Array.from({ length: 6 }, (_, i) => file(`f${i}.png`)));
    expect(screen.getByRole("alert")).toHaveTextContent(/at most 5 files/i);
    expect(within(screen.getByRole("list", { name: "Attached files" })).getAllByRole("listitem")).toHaveLength(5);
  });

  it("removes an attached file", async () => {
    const u = user();
    render(<DefectForm onSubmitted={vi.fn()} onCancel={vi.fn()} />);
    await u.upload(screen.getByLabelText("Attachment files"), file("a.png"));
    await u.click(screen.getByRole("button", { name: "Remove a.png" }));
    expect(screen.queryByText("a.png")).not.toBeInTheDocument();
  });

  it.each([
    ["title", /^title/i],
    ["description", /^description/i],
    ["severity", /^severity/i],
  ])("refuses an empty %s and calls no API (AC19)", async (field, label) => {
    const u = user();
    render(<DefectForm onSubmitted={vi.fn()} onCancel={vi.fn()} />);
    await fillRequired(u);
    const control = screen.getByLabelText(label);
    if (field === "severity") await u.selectOptions(control, "");
    else await u.clear(control);
    await u.click(screen.getByRole("button", { name: "Submit defect" }));
    expect(control).toHaveAttribute("aria-invalid", "true");
    expect(client.reportDefect).not.toHaveBeenCalled();
  });

  it("treats a whitespace-only title as empty (AC19)", async () => {
    const u = user();
    render(<DefectForm onSubmitted={vi.fn()} onCancel={vi.fn()} />);
    await fillRequired(u);
    await u.clear(screen.getByLabelText(/^title/i));
    await u.type(screen.getByLabelText(/^title/i), "   ");
    await u.click(screen.getByRole("button", { name: "Submit defect" }));
    expect(screen.getByLabelText(/^title/i)).toHaveAttribute("aria-invalid", "true");
    expect(client.reportDefect).not.toHaveBeenCalled();
  });

  it.each([
    ["a failed result", () => vi.mocked(client.reportDefect).mockResolvedValue({ ok: false, code: "unknown" })],
    ["a network error", () => vi.mocked(client.reportDefect).mockRejectedValue(new Error("offline"))],
  ])("keeps the content and shows an error after %s (AC17, AC18)", async (_name, arrange) => {
    arrange();
    const onSubmitted = vi.fn();
    const u = user();
    render(<DefectForm onSubmitted={onSubmitted} onCancel={vi.fn()} />);
    await fillRequired(u);
    await u.upload(screen.getByLabelText("Attachment files"), file("a.png"));
    await u.click(screen.getByRole("button", { name: "Submit defect" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/could not be submitted/i);
    expect(screen.getByLabelText(/^title/i)).toHaveValue("Checkout total wrong");
    expect(screen.getByLabelText(/^description/i)).toHaveValue("Discount ignored");
    expect(screen.getByLabelText(/^severity/i)).toHaveValue("High");
    expect(screen.getByText("a.png")).toBeInTheDocument();
    expect(onSubmitted).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Submit defect" })).toBeEnabled();
  });

  it("calls onCancel", async () => {
    const onCancel = vi.fn();
    render(<DefectForm onSubmitted={vi.fn()} onCancel={onCancel} />);
    await user().click(screen.getByRole("button", { name: "Cancel" }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});
