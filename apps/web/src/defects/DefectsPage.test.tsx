import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DefectsPage } from "./DefectsPage";
import * as client from "./defectsClient";

vi.mock("./defectsClient");

const user = () => userEvent.setup({ applyAccept: false });
const open = (u: ReturnType<typeof user>) => u.click(screen.getByRole("button", { name: /report defect/i }));

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(client.reportDefect).mockResolvedValue({ ok: true });
});
afterEach(() => vi.resetAllMocks());

describe("DefectsPage", () => {
  it("hides Report defect from the read-only executive (AC2)", () => {
    render(<DefectsPage role="read_only_executive" />);
    expect(screen.queryByRole("button", { name: /report defect/i })).not.toBeInTheDocument();
  });

  it.each(["employee", "manager", "hr_admin"] as const)("opens the form for %s (AC3)", async (role) => {
    const u = user();
    render(<DefectsPage role={role} />);
    await open(u);
    expect(screen.getByRole("heading", { name: "Report defect" })).toBeInTheDocument();
  });

  it("returns to the list after Submit (AC13)", async () => {
    const u = user();
    render(<DefectsPage role="hr_admin" />);
    await open(u);
    await u.type(screen.getByLabelText(/^title/i), "T");
    await u.type(screen.getByLabelText(/^description/i), "D");
    await u.selectOptions(screen.getByLabelText(/^severity/i), "Low");
    await u.click(screen.getByRole("button", { name: "Submit defect" }));
    expect(await screen.findByRole("region", { name: "Defects list" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Report defect" })).not.toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Defect reported");
  });

  it("returns to the list on Cancel without calling the API (AC14)", async () => {
    const u = user();
    render(<DefectsPage role="employee" />);
    await open(u);
    await u.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByRole("region", { name: "Defects list" })).toBeInTheDocument();
    expect(client.reportDefect).not.toHaveBeenCalled();
  });

  it("reopens empty after Cancel (AC16)", async () => {
    const u = user();
    render(<DefectsPage role="employee" />);
    await open(u);
    await u.type(screen.getByLabelText(/^title/i), "Typed title");
    await u.upload(screen.getByLabelText("Attachment files"), new File(["x"], "a.png"));
    await u.click(screen.getByRole("button", { name: "Cancel" }));
    await open(u);
    expect(screen.getByLabelText(/^title/i)).toHaveValue("");
    expect(screen.queryAllByRole("listitem")).toHaveLength(0);
  });
});
