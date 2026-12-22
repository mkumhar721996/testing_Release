import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { RecordDocuments } from "./RecordDocuments";
import * as client from "./documentsClient";

vi.mock("./documentsClient");
afterEach(() => vi.resetAllMocks());

const doc = (n: number, over: Partial<client.RecordDocument> = {}): client.RecordDocument => ({
  id: `d${n}`,
  category: "Contract",
  fileName: `file-${n}.pdf`,
  contentType: "application/pdf",
  sizeBytes: 96 * 1024,
  uploadedByName: "Helen Marsh",
  createdAt: "2026-01-09T10:00:00Z",
  ...over,
});
const four = [doc(1), doc(2, { category: "ID" }), doc(3, { category: "Certificate" }), doc(4)];
const list = (over: Partial<client.DocumentList>): client.DocumentList => ({
  scope: "all",
  canUpload: true,
  documents: four,
  ...over,
});
const user = () => userEvent.setup({ applyAccept: false });
const pick = async (name: string, type: string, size = 10) => {
  const file = new File([new Uint8Array(Math.min(size, 16))], name, { type });
  Object.defineProperty(file, "size", { value: size });
  await user().upload(screen.getByLabelText("File"), file);
  await user().click(screen.getByRole("button", { name: "Upload document" }));
};

describe("RecordDocuments", () => {
  it("shows HR the form and every row (AC1, AC2)", async () => {
    vi.mocked(client.listDocuments).mockResolvedValue(list({}));
    render(<RecordDocuments employeeId="e1" role="hr_admin" />);
    expect(await screen.findByText("4 documents")).toBeInTheDocument();
    expect(screen.getByRole("form", { name: "Upload a document" })).toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(4);
    expect(screen.getAllByText("Uploaded 09 Jan 2026 by Helen Marsh")).toHaveLength(4);
    expect(screen.getAllByText("PDF, 96 KB")).toHaveLength(4);
    expect(screen.getAllByRole("button", { name: "Download" })).toHaveLength(4);
  });

  it("shows the empty state to HR", async () => {
    vi.mocked(client.listDocuments).mockResolvedValue(list({ documents: [] }));
    render(<RecordDocuments employeeId="e1" role="hr_admin" />);
    expect(await screen.findByText("No documents on this record yet.")).toBeInTheDocument();
    expect(screen.getByText("0 documents")).toBeInTheDocument();
  });

  it("lists the new document with a success alert after an upload (AC1)", async () => {
    vi.mocked(client.listDocuments).mockResolvedValue(list({ documents: [doc(1)] }));
    vi.mocked(client.uploadDocument).mockResolvedValue({
      ok: true,
      document: doc(9, { fileName: "contract.pdf" }),
    });
    render(<RecordDocuments employeeId="e1" role="hr_admin" />);
    await screen.findByText("1 document");
    await pick("contract.pdf", "application/pdf");
    expect(await screen.findByText('Added "contract.pdf" as Contract. It is now listed on this record.')).toBeInTheDocument();
    expect(client.uploadDocument).toHaveBeenCalledWith("e1", "Contract", expect.any(File));
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    expect(screen.getByText("contract.pdf").closest("li")).toHaveClass("is-new");
  });

  it("shows the inline type error and does not upload (AC8)", async () => {
    vi.mocked(client.listDocuments).mockResolvedValue(list({}));
    render(<RecordDocuments employeeId="e1" role="hr_admin" />);
    await screen.findByText("4 documents");
    await pick("signed-offer.xlsx", "application/vnd.ms-excel");
    expect(await screen.findByRole("alert")).toHaveTextContent('"signed-offer.xlsx" is not an allowed file type');
    expect(client.uploadDocument).not.toHaveBeenCalled();
    expect(screen.getByLabelText("File")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getAllByRole("listitem")).toHaveLength(4);
  });

  it("shows the inline size error and does not upload (AC9)", async () => {
    vi.mocked(client.listDocuments).mockResolvedValue(list({}));
    render(<RecordDocuments employeeId="e1" role="hr_admin" />);
    await screen.findByText("4 documents");
    await pick("scan-bundle.pdf", "application/pdf", 14.2 * 1024 * 1024);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      '"scan-bundle.pdf" is 14.2 MB, larger than the 10 MB maximum',
    );
    expect(client.uploadDocument).not.toHaveBeenCalled();
    expect(screen.getAllByRole("listitem")).toHaveLength(4);
  });

  it.each(["document_too_large", "document_type_invalid"])("shows a server rejection %s inline", async (code) => {
    vi.mocked(client.listDocuments).mockResolvedValue(list({}));
    vi.mocked(client.uploadDocument).mockResolvedValue({ ok: false, code });
    render(<RecordDocuments employeeId="e1" role="hr_admin" />);
    await screen.findByText("4 documents");
    await pick("a.pdf", "application/pdf");
    expect(await screen.findByRole("alert")).toHaveTextContent(
      code === "document_too_large" ? "larger than the 10 MB maximum" : "is not an allowed file type",
    );
    expect(screen.getAllByRole("listitem")).toHaveLength(4);
  });

  it("asks for a file when none is chosen", async () => {
    vi.mocked(client.listDocuments).mockResolvedValue(list({}));
    render(<RecordDocuments employeeId="e1" role="hr_admin" />);
    await screen.findByText("4 documents");
    await user().click(screen.getByRole("button", { name: "Upload document" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Choose a file to upload.");
    expect(client.uploadDocument).not.toHaveBeenCalled();
  });

  it("shows an employee their own rows and no form (AC3)", async () => {
    vi.mocked(client.listDocuments).mockResolvedValue(list({ scope: "own", canUpload: false }));
    render(<RecordDocuments employeeId="e1" role="employee" />);
    expect(await screen.findByText(/Only HR can add documents/)).toBeInTheDocument();
    expect(screen.queryByRole("form", { name: "Upload a document" })).not.toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(4);
  });

  it("says no documents to show to another employee (AC4)", async () => {
    vi.mocked(client.listDocuments).mockResolvedValue(list({ scope: "none", canUpload: false, documents: [] }));
    render(<RecordDocuments employeeId="e1" role="employee" />);
    expect(await screen.findByText("No documents to show.")).toBeInTheDocument();
    expect(screen.getByText("You can only see the documents on your own record.")).toBeInTheDocument();
    expect(screen.queryByRole("listitem")).not.toBeInTheDocument();
  });

  it("says managers do not see documents (AC5)", async () => {
    vi.mocked(client.listDocuments).mockResolvedValue(list({ scope: "none", canUpload: false, documents: [] }));
    render(<RecordDocuments employeeId="e1" role="manager" />);
    expect(await screen.findByText("No documents to show.")).toBeInTheDocument();
    expect(
      screen.getByText("Managers do not see record documents. Ask HR if you need one."),
    ).toBeInTheDocument();
  });

  it("shows a loading state", () => {
    vi.mocked(client.listDocuments).mockReturnValue(new Promise(() => undefined));
    const { container } = render(<RecordDocuments employeeId="e1" role="hr_admin" />);
    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull();
    expect(screen.getByText("Loading documents…")).toBeInTheDocument();
  });

  it("shows a load error and reloads on Try again", async () => {
    vi.mocked(client.listDocuments).mockRejectedValueOnce(new Error("down")).mockResolvedValue(list({}));
    render(<RecordDocuments employeeId="e1" role="hr_admin" />);
    expect(await screen.findByRole("alert")).toHaveTextContent("The documents on this record could not be loaded");
    await user().click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("4 documents")).toBeInTheDocument();
  });

  it("downloads through the client", async () => {
    vi.mocked(client.listDocuments).mockResolvedValue(list({ documents: [doc(1)] }));
    render(<RecordDocuments employeeId="e1" role="hr_admin" />);
    const row = (await screen.findAllByRole("listitem"))[0];
    await user().click(within(row).getByRole("button", { name: "Download" }));
    expect(client.downloadDocument).toHaveBeenCalledWith("e1", expect.objectContaining({ id: "d1" }));
  });

  it("tells HR when a download fails", async () => {
    vi.mocked(client.listDocuments).mockResolvedValue(list({ documents: [doc(1)] }));
    vi.mocked(client.downloadDocument).mockRejectedValue(new Error("offline"));
    render(<RecordDocuments employeeId="e1" role="hr_admin" />);
    const row = (await screen.findAllByRole("listitem"))[0];
    await user().click(within(row).getByRole("button", { name: "Download" }));
    expect(await screen.findByRole("alert")).toHaveTextContent('"file-1.pdf" could not be downloaded');
  });

  it("shows an error and re-enables the form when the upload request fails", async () => {
    vi.mocked(client.listDocuments).mockResolvedValue(list({ documents: [doc(1)] }));
    vi.mocked(client.uploadDocument).mockRejectedValue(new TypeError("Failed to fetch"));
    render(<RecordDocuments employeeId="e1" role="hr_admin" />);
    await screen.findByText("1 document");
    await pick("contract.pdf", "application/pdf");
    expect(await screen.findByRole("alert")).toHaveTextContent("The document was not added. Try again.");
    expect(screen.getByRole("button", { name: "Upload document" })).toBeEnabled();
    expect(screen.getByText("1 document")).toBeInTheDocument();
  });
});
