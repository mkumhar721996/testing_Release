export const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024;

const TYPES: Record<string, string[]> = {
  "application/pdf": [".pdf"],
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [".docx"],
  "image/jpeg": [".jpg", ".jpeg"],
  "image/png": [".png"],
};

const NOT_ADDED = "The document was not added.";

export const typeError = (name: string) =>
  `"${name}" is not an allowed file type. Choose a PDF, DOCX, JPG or PNG file. ${NOT_ADDED}`;

export const sizeError = (name: string, size?: number) =>
  `"${name}" is ${size === undefined ? "" : `${(size / (1024 * 1024)).toFixed(1)} MB, `}larger than the 10 MB maximum. Compress it or split it into smaller files. ${NOT_ADDED}`;

/** The inline error text for a file that may not be uploaded, or null. Type is checked before size. */
export function validateDocument(file: { name: string; type: string; size: number }): string | null {
  const extensions = TYPES[file.type];
  const name = file.name.toLowerCase();
  if (!extensions || !extensions.some((ext) => name.endsWith(ext))) return typeError(file.name);
  if (file.size > MAX_DOCUMENT_BYTES) return sizeError(file.name, file.size);
  return null;
}
