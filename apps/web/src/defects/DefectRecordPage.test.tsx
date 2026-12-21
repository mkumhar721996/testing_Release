import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DefectRecordPage } from "./DefectRecordPage";
import * as client from "./defectsClient";

vi.mock("./defectsClient", async (original) => ({
  ...(await original<typeof client>()),
  getDefect: vi.fn(),
  postComment: vi.fn(),
}));

const defect: client.Defect = {
  id: "d1",
  number: "DEF-1042",
  title: "CSV export drops rows",
  product: "Records",
  status: "In Progress",
  severity: "High",
  component: "Records export",
  environment: "Staging",
  reporterName: "Priya Nair",
  ownerName: "Marcus Webb",
  createdAt: "2026-11-12T09:00:00Z",
};
const first: client.DefectComment = {
  id: "c1",
  authorName: "Priya Nair",
  body: "Reproduced on build 2026.11.4.",
  createdAt: "2026-11-13T09:14:00Z",
};
const second: client.DefectComment = {
  id: "c2",
  authorName: "Marcus Webb",
  body: "Fix is in review.",
  createdAt: "2026-11-13T15:40:00Z",
};
const record = (over: Partial<client.DefectRecord> = {}): client.DefectRecord => ({
  defect,
  comments: [first, second],
  viewerName: "Dana Okafor",
  ...over,
});

beforeEach(() => {
  vi.mocked(client.getDefect).mockResolvedValue(record());
});
afterEach(() => vi.resetAllMocks());

describe("DefectRecordPage", () => {
  it("shows each comment with its author and written-at time, in API order (AC2-4)", async () => {
    render(<DefectRecordPage id="d1" />);
    const items = await within(await screen.findByRole("list", { name: "Comments on this defect" })).findAllByRole(
      "listitem",
    );
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent("Priya Nair");
    expect(items[1]).toHaveTextContent("Marcus Webb");
    const time = items[0].querySelector("time");
    expect(time).toHaveAttribute("datetime", first.createdAt);
    expect(time).toHaveTextContent("13 Nov 2026, 09:14 UTC");
  });

  it("refuses a blank post inline without calling the server (AC7, AC8)", async () => {
    render(<DefectRecordPage id="d1" />);
    const box = await screen.findByLabelText("Add a comment");
    await userEvent.type(box, "   ");
    await userEvent.click(screen.getByRole("button", { name: "Post comment" }));
    expect(screen.getByText("Comment is empty. Write something before posting.")).toBeVisible();
    expect(box).toHaveAttribute("aria-invalid", "true");
    expect(box).toHaveFocus();
    expect(client.postComment).not.toHaveBeenCalled();
  });

  it("appends a posted comment and confirms it (AC1)", async () => {
    vi.mocked(client.postComment).mockResolvedValue({
      ok: true,
      comment: { id: "c3", authorName: "Dana Okafor", body: "Retested", createdAt: "2026-12-09T14:05:00Z" },
    });
    render(<DefectRecordPage id="d1" />);
    await userEvent.type(await screen.findByLabelText("Add a comment"), "  Retested ");
    await userEvent.click(screen.getByRole("button", { name: "Post comment" }));
    expect(client.postComment).toHaveBeenCalledWith("d1", "Retested");
    expect(await screen.findByText("Retested")).toBeInTheDocument();
    expect(screen.getAllByRole("status").map((s) => s.textContent)).toContain("Comment posted on DEF-1042");
    expect(screen.getAllByRole("listitem").some((li) => li.textContent?.includes("Dana Okafor"))).toBe(true);
  });

  it("shows the server's empty refusal when the browser check is bypassed (AC7)", async () => {
    vi.mocked(client.postComment).mockResolvedValue({ ok: false, code: "comment_empty" });
    render(<DefectRecordPage id="d1" />);
    await userEvent.type(await screen.findByLabelText("Add a comment"), "x");
    await userEvent.click(screen.getByRole("button", { name: "Post comment" }));
    expect(await screen.findByText("Comment is empty. Write something before posting.")).toBeVisible();
  });

  it("shows a no-access page, and no comment text, for a defect the team does not own (AC6)", async () => {
    vi.mocked(client.getDefect).mockRejectedValue(new client.DefectLoadError("not_available"));
    render(<DefectRecordPage id="d1" />);
    expect(await screen.findByText("This defect is not available to your team")).toBeInTheDocument();
    expect(screen.queryByText(first.body)).not.toBeInTheDocument();
  });

  it("lets a Closed defect take comments and says so (AC9)", async () => {
    vi.mocked(client.getDefect).mockResolvedValue(record({ defect: { ...defect, status: "Closed" } }));
    render(<DefectRecordPage id="d1" />);
    expect(await screen.findByText("This defect is Closed. You can still comment on it.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Post comment" })).toBeEnabled();
  });

  it("invites the first comment when there are none", async () => {
    vi.mocked(client.getDefect).mockResolvedValue(record({ comments: [] }));
    render(<DefectRecordPage id="d1" />);
    expect(await screen.findByText("No comments on this defect yet.")).toBeInTheDocument();
  });

  it("offers Try again when the load fails", async () => {
    vi.mocked(client.getDefect).mockRejectedValueOnce(new client.DefectLoadError("failed"));
    render(<DefectRecordPage id="d1" />);
    expect(await screen.findByText("Defect could not be loaded")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText(first.body)).toBeInTheDocument();
    expect(client.getDefect).toHaveBeenCalledTimes(2);
  });

  it("names the poster in the hint", async () => {
    render(<DefectRecordPage id="d1" />);
    expect(
      await screen.findByText("Posting as Dana Okafor. Visible to every team that owns this product."),
    ).toBeInTheDocument();
  });
});
