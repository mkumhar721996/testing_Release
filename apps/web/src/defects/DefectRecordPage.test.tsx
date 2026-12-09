import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DefectRecordPage } from "./DefectRecordPage";
import * as client from "./defectsClient";

vi.mock("./defectsClient");

const record = (over: Partial<client.DefectRecord> = {}): client.DefectRecord => ({
  id: "d1",
  key: "DEF-1042",
  title: "Crash on save",
  status: "In Progress",
  product: "Records",
  severity: "High",
  component: "Editor",
  reporter: "Priya Nair",
  owner: null,
  created: "2026-12-01T10:00:00Z",
  environment: null,
  comments: [
    { id: "c1", author: "Priya Nair", at: "2026-12-01T10:00:00Z", body: "First one" },
    { id: "c2", author: "Sam Lee", at: "2026-12-02T11:30:00Z", body: "Second one" },
  ],
  ...over,
});
const user = () => userEvent.setup({ applyAccept: false });
const EMPTY = "Comment is empty. Write something before posting.";

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(client.getDefect).mockResolvedValue({ ok: true, record: record() });
});

describe("DefectRecordPage", () => {
  it("lists both comments with author and time (AC2, AC3, AC4)", async () => {
    render(<DefectRecordPage id="d1" />);
    const list = await screen.findByRole("list", { name: "Comments on this defect" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(2);
    expect(screen.getByText("Priya Nair", { selector: ".comment-author" })).toBeInTheDocument();
    expect(screen.getByText("Sam Lee")).toBeInTheDocument();
    const times = within(list).getAllByText(/UTC$/);
    expect(times.map((t) => t.textContent)).toEqual(["1 Dec 2026, 10:00 UTC", "2 Dec 2026, 11:30 UTC"]);
    expect(times[0]).toHaveAttribute("datetime", "2026-12-01T10:00:00Z");
  });

  it("shows the empty state when there are no comments", async () => {
    vi.mocked(client.getDefect).mockResolvedValue({ ok: true, record: record({ comments: [] }) });
    render(<DefectRecordPage id="d1" />);
    expect(await screen.findByText("No comments on this defect yet.")).toBeInTheDocument();
  });

  it("refuses a blank post with a visible message and no request (AC7, AC8)", async () => {
    render(<DefectRecordPage id="d1" />);
    await screen.findByLabelText("Add a comment");
    await user().click(screen.getByRole("button", { name: "Post comment" }));
    expect(screen.getByRole("alert")).toHaveTextContent(EMPTY);
    expect(screen.getByLabelText("Add a comment")).toHaveAttribute("aria-invalid", "true");
    expect(client.postComment).not.toHaveBeenCalled();
  });

  it("appends the posted comment and clears the box (AC1)", async () => {
    vi.mocked(client.postComment).mockResolvedValue({
      ok: true,
      comment: { id: "c3", author: "Dana Okafor", at: "2026-12-09T14:05:00Z", body: "Repro on build 412" },
    });
    render(<DefectRecordPage id="d1" />);
    const u = user();
    await u.type(await screen.findByLabelText("Add a comment"), "Repro on build 412");
    await u.click(screen.getByRole("button", { name: "Post comment" }));
    expect(await screen.findByText("Repro on build 412")).toBeInTheDocument();
    expect(client.postComment).toHaveBeenCalledWith("d1", "Repro on build 412");
    expect(screen.getByLabelText("Add a comment")).toHaveValue("");
    expect(screen.getByText("9 Dec 2026, 14:05 UTC")).toBeInTheDocument();
  });

  it("keeps the typed text when the post fails", async () => {
    vi.mocked(client.postComment).mockResolvedValue({ ok: false, code: "unknown" });
    render(<DefectRecordPage id="d1" />);
    const u = user();
    await u.type(await screen.findByLabelText("Add a comment"), "Keep me");
    await u.click(screen.getByRole("button", { name: "Post comment" }));
    expect(await screen.findByText("Comment was not posted. Your text is kept; try again.")).toBeInTheDocument();
    expect(screen.getByLabelText("Add a comment")).toHaveValue("Keep me");
  });

  it("still takes comments on a Closed defect (AC9)", async () => {
    vi.mocked(client.getDefect).mockResolvedValue({ ok: true, record: record({ status: "Closed" }) });
    render(<DefectRecordPage id="d1" />);
    expect(await screen.findByText("This defect is Closed. You can still comment on it.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Post comment" })).toBeEnabled();
  });

  it("shows no record and no comments when the defect is not available (AC6)", async () => {
    vi.mocked(client.getDefect).mockResolvedValue({ ok: false, code: "not_available" });
    render(<DefectRecordPage id="d1" />);
    expect(await screen.findByText("This defect is not available to your team")).toBeInTheDocument();
    expect(screen.queryByLabelText("Add a comment")).not.toBeInTheDocument();
    expect(screen.queryByText("Comments")).not.toBeInTheDocument();
  });

  it("shows a loading skeleton, then an error with Try again", async () => {
    vi.mocked(client.getDefect).mockResolvedValueOnce({ ok: false, code: "error" });
    const { container } = render(<DefectRecordPage id="d1" />);
    expect(container.querySelector("[aria-busy='true']")).not.toBeNull();
    expect(await screen.findByText("Defect could not be loaded")).toBeInTheDocument();
    await user().click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByLabelText("Add a comment")).toBeInTheDocument();
  });
});
