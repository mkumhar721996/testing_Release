import { BadRequestException } from '@nestjs/common';

export const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024;
export const DOCUMENT_CATEGORIES = ['Contract', 'ID', 'Certificate'] as const;
export type DocumentCategory = (typeof DOCUMENT_CATEGORIES)[number];
export const DOCUMENT_TYPES: Record<string, string[]> = {
  'application/pdf': ['.pdf'],
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': [
    '.docx',
  ],
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
};

const reject = (code: string) => new BadRequestException({ code });

/** Type first, then size; both the MIME type and the extension must be allowed. */
export function assertDocument(file: {
  originalname: string;
  mimetype: string;
  size: number;
}): void {
  const extensions = DOCUMENT_TYPES[file.mimetype];
  const name = file.originalname.toLowerCase();
  if (!extensions || !extensions.some((ext) => name.endsWith(ext))) {
    throw reject('document_type_invalid');
  }
  if (file.size > MAX_DOCUMENT_BYTES) throw reject('document_too_large');
}

export function parseCategory(value: unknown): DocumentCategory {
  const found = DOCUMENT_CATEGORIES.find((c) => c === value);
  if (!found) throw reject('document_category_invalid');
  return found;
}
