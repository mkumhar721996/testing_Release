import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DefectRecordPage } from "./DefectRecordPage";
import * as client from "./defectsClient";

vi.mock("./defectsClient");

const first: client.Comment = { id: "c1", author: "Priya Nair", at: "2026-12-01T10:00:00Z", body: "Repro on build 412" };
const second: client.Comment = { id: "c2", author: "Tom Okafor", at: "2026-12-02T09:30:00Z", body: "Fix is in review" };

const defect = (over: Partial<client.DefectRecord> = {}): client.DefectRecord => ({
  id: "d1",
  key: "DEF-7",
  title: "Crash on save",
  status: "In Progress",
  product: "Records",
  severity: "High",
  component: "Editor",
  reporter: "Priya Nair",
  owner: null,
  created: "2026-12-01T10:00:00Z",
  environment: null,
  viewer: "Dana Okafor",
  comments: [first, second],
  ...over,
});

const load = (d: client.DefectRecord) => vi.mocked(client.getDefect).mockResolvedValue({ ok: true, defect: d });
const user = () => userEvent.setup({ applyAccept: false });

beforeEach(() => load(defect()));
afterEach(() => vi.resetAllMocks());

describe("DefectRecordPage", () => {
  it("lists both comments with author and time in UTC (AC2-4)", async () => {
    render(<DefectRecordPage id="d1" />);
    const list = await screen.findByRole("list", { name: "Comments on this defect" });
    const items = within(list).getAllByRole("listitem");
    expect(items).toHaveLength(2);
    expect(within(items[0]).getByText("Priya Nair")).toBeInTheDocument();
    expect(within(items[0]).getByText("1 Dec 2026, 10:00 UTC")).toBeInTheDocument();
    expect(within(items[1]).getByText("Fix is in review")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /Comments \(2\)/ })).toBeInTheDocument();
  });

  it("shows an empty message when there are no comments (AC5)", async () => {
    load(defect({ comments: [] }));
    render(<DefectRecordPage id="d1" />);
    expect(await screen.findByText("No comments on this defect yet.")).toBeInTheDocument();
  });

  it("posts a comment and shows it with a confirmation (AC1)", async () => {
    vi.mocked(client.postComment).mockResolvedValue({
      ok: true,
      comment: { id: "c3", author: "Dana Okafor", at: "2026-12-09T14:05:00Z", body: "Checked on 413" },
    });
    render(<DefectRecordPage id="d1" />);
    const box = await screen.findByLabelText("Add a comment");
    await user().type(box, "  Checked on 413 ");
    await user().click(screen.getByRole("button", { name: "Post comment" }));
    const list = screen.getByRole("list", { name: "Comments on this defect" });
    expect(await within(list).findByText("Checked on 413")).toBeInTheDocument();
    expect(within(list).getAllByRole("listitem")).toHaveLength(3);
    expect(within(list).getByText("9 Dec 2026, 14:05 UTC")).toBeInTheDocument();
    expect(client.postComment).toHaveBeenCalledWith("d1", "Checked on 413");
    expect(screen.getAllByText("Comment posted on DEF-7").length).toBeGreaterThan(0);
    expect(box).toHaveValue("");
  });

  it("refuses an empty comment with a visible message and no request (AC7, AC8)", async () => {
    render(<DefectRecordPage id="d1" />);
    const box = await screen.findByLabelText("Add a comment");
    await user().type(box, "   ");
    await user().click(screen.getByRole("button", { name: "Post comment" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Comment is empty. Write something before posting.");
    expect(box).toHaveAttribute("aria-invalid", "true");
    expect(box).toHaveFocus();
    expect(client.postComment).not.toHaveBeenCalled();
  });

  it("keeps the text and says so when posting fails", async () => {
    vi.mocked(client.postComment).mockResolvedValue({ ok: false, code: "network" });
    render(<DefectRecordPage id="d1" />);
    const box = await screen.findByLabelText("Add a comment");
    await user().type(box, "Keep me");
    await user().click(screen.getByRole("button", { name: "Post comment" }));
    expect(await screen.findByText(/Comment was not posted/)).toBeInTheDocument();
    expect(box).toHaveValue("Keep me");
  });

  it("says a Closed defect still takes comments (AC9)", async () => {
    load(defect({ status: "Closed" }));
    render(<DefectRecordPage id="d1" />);
    expect(await screen.findByText("This defect is Closed. You can still comment on it.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Post comment" })).toBeEnabled();
  });

  it("shows no record or comments when the team does not own the product (AC6)", async () => {
    vi.mocked(client.getDefect).mockResolvedValue({ ok: false, reason: "not_available" });
    render(<DefectRecordPage id="d9" />);
    expect(await screen.findByText("This defect is not available to your team")).toBeInTheDocument();
    expect(screen.queryByLabelText("Add a comment")).not.toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Comments on this defect" })).not.toBeInTheDocument();
  });

  it("offers a retry when the record cannot be loaded", async () => {
    vi.mocked(client.getDefect).mockResolvedValueOnce({ ok: false, reason: "error" });
    render(<DefectRecordPage id="d1" />);
    expect(await screen.findByText("Defect could not be loaded")).toBeInTheDocument();
    await user().click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByLabelText("Add a comment")).toBeInTheDocument();
  });
});
