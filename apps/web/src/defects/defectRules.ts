export const MAX_ATTACHMENTS = 5;
export const MAX_ATTACHMENT_BYTES = 1_048_576;
export const SEVERITIES = ["Critical", "High", "Medium", "Low"] as const;

/** Extension-only allowlist, identical to the API's. The MIME type is ignored. */
const ALLOWED_EXTENSIONS = [
  "png", "jpg", "jpeg", "gif", "webp", "bmp", "svg", "pdf", "txt", "log",
  "doc", "docx", "xls", "xlsx", "ppt", "pptx",
];

export const ACCEPT = ALLOWED_EXTENSIONS.map((e) => `.${e}`).join(",");

export type RejectReason = "unsupported type" | "too large" | "too many files";
export type Rejection = { name: string; reason: RejectReason; message: string };

export type RequiredValues = { title: string; description: string; severity: string };
export type RequiredErrors = Partial<Record<keyof RequiredValues, string>>;

export function validateRequired(v: RequiredValues): RequiredErrors {
  const errors: RequiredErrors = {};
  if (!v.title.trim()) errors.title = "Enter a short title so others can find this defect.";
  if (!v.description.trim()) errors.description = "Describe what happened and what you expected.";
  if (!v.severity) errors.severity = "Choose a severity: Critical, High, Medium or Low.";
  return errors;
}

function extensionOf(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot < 0 ? "" : name.slice(dot + 1).toLowerCase();
}

/** Checks each incoming file in turn: type, then size, then count. */
export function addAttachments(current: File[], incoming: File[]): { files: File[]; rejected: Rejection[] } {
  const files = [...current];
  const rejected: Rejection[] = [];
  for (const file of incoming) {
    const { name } = file;
    if (!ALLOWED_EXTENSIONS.includes(extensionOf(name))) {
      rejected.push({
        name,
        reason: "unsupported type",
        message: `"${name}" was not added: unsupported file type. Attach images, PDF, text, log or Office files.`,
      });
    } else if (file.size > MAX_ATTACHMENT_BYTES) {
      rejected.push({ name, reason: "too large", message: `"${name}" was not added: over the 10 MB limit.` });
    } else if (files.length >= MAX_ATTACHMENTS) {
      rejected.push({
        name,
        reason: "too many files",
        message: `"${name}" was not added: you can attach at most ${MAX_ATTACHMENTS} files.`,
      });
    } else {
      files.push(file);
    }
  }
  return { files, rejected };
}
