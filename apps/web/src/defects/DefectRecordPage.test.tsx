import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DefectRecordPage } from "./DefectRecordPage";
import * as client from "./defectsClient";

vi.mock("./defectsClient");

const comment = (id: string, authorName: string, body: string, createdAt: string): client.DefectComment => ({
  id,
  defectId: "d1",
  authorName,
  body,
  createdAt,
});
const record = (over: Partial<client.Defect> = {}, comments: client.DefectComment[] = []): client.DefectRecord => ({
  defect: {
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
    createdAt: "2026-11-12T10:00:00Z",
    ...over,
  },
  comments,
  viewerName: "Dana Okafor",
});
const loaded = (r: client.DefectRecord) => vi.mocked(client.getDefect).mockResolvedValue({ ok: true, record: r });

beforeEach(() => vi.resetAllMocks());

describe("DefectRecordPage", () => {
  it("shows each comment with its author and written-at time, in API order (AC2-4)", async () => {
    loaded(
      record({}, [
        comment("c1", "Priya Nair", "Reproduced on 2026.11.4", "2026-11-13T09:14:00Z"),
        comment("c2", "Marcus Webb", "Fix is in review", "2026-11-13T15:40:00Z"),
      ]),
    );
    render(<DefectRecordPage id="d1" />);
    const list = await screen.findByRole("list", { name: "Comments on this defect" });
    const items = within(list).getAllByRole("listitem");
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent("Priya Nair");
    expect(items[1]).toHaveTextContent("Marcus Webb");
    const time = items[0].querySelector("time");
    expect(time).toHaveAttribute("datetime", "2026-11-13T09:14:00Z");
    expect(time).toHaveTextContent("13 Nov 2026, 09:14 UTC");
  });

  it("refuses a blank comment inline and does not post it (AC7, AC8)", async () => {
    loaded(record());
    render(<DefectRecordPage id="d1" />);
    const box = await screen.findByLabelText("Add a comment");
    await userEvent.type(box, "   ");
    await userEvent.click(screen.getByRole("button", { name: "Post comment" }));
    expect(screen.getByText("Comment is empty. Write something before posting.")).toBeInTheDocument();
    expect(box).toHaveAttribute("aria-invalid", "true");
    expect(box).toHaveFocus();
    expect(client.postComment).not.toHaveBeenCalled();
  });

  it("appends a posted comment and confirms with a toast (AC1)", async () => {
    loaded(record());
    vi.mocked(client.postComment).mockResolvedValue({
      ok: true,
      comment: comment("c9", "Dana Okafor", "Retested on staging", "2026-12-09T14:05:00Z"),
    });
    render(<DefectRecordPage id="d1" />);
    await userEvent.type(await screen.findByLabelText("Add a comment"), "  Retested on staging ");
    await userEvent.click(screen.getByRole("button", { name: "Post comment" }));
    expect(await screen.findByText("Comment posted on DEF-1042")).toBeInTheDocument();
    expect(client.postComment).toHaveBeenCalledWith("d1", "Retested on staging");
    expect(screen.getByText("Retested on staging")).toBeInTheDocument();
    expect(screen.queryByText("No comments on this defect yet.")).not.toBeInTheDocument();
  });

  it("shows the server's empty refusal as the same message", async () => {
    loaded(record());
    vi.mocked(client.postComment).mockResolvedValue({ ok: false, code: "comment_empty" });
    render(<DefectRecordPage id="d1" />);
    await userEvent.type(await screen.findByLabelText("Add a comment"), "x");
    await userEvent.click(screen.getByRole("button", { name: "Post comment" }));
    expect(await screen.findByText("Comment is empty. Write something before posting.")).toBeInTheDocument();
  });

  it("shows the no-access page and no comment text for an unowned defect (AC6)", async () => {
    vi.mocked(client.getDefect).mockResolvedValue({ ok: false, code: "defect_not_found" });
    render(<DefectRecordPage id="d1" />);
    expect(await screen.findByText("This defect is not available to your team")).toBeInTheDocument();
    expect(screen.queryByLabelText("Add a comment")).not.toBeInTheDocument();
  });

  it("accepts comments on a Closed defect and says so (AC9)", async () => {
    loaded(record({ status: "Closed" }));
    render(<DefectRecordPage id="d1" />);
    expect(await screen.findByText("This defect is Closed. You can still comment on it.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Post comment" })).toBeEnabled();
  });

  it("invites the first comment when there are none", async () => {
    loaded(record());
    render(<DefectRecordPage id="d1" />);
    expect(await screen.findByText("No comments on this defect yet.")).toBeInTheDocument();
  });

  it("shows a load error and refetches on Try again", async () => {
    vi.mocked(client.getDefect).mockRejectedValueOnce(new Error("down"));
    loaded(record());
    render(<DefectRecordPage id="d1" />);
    expect(await screen.findByText("Defect could not be loaded")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("CSV export drops rows")).toBeInTheDocument();
    expect(client.getDefect).toHaveBeenCalledTimes(2);
  });
});
