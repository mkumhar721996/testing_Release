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

/** Leading bytes each allowed MIME type must start with (DOCX is a zip). */
const SIGNATURES: Record<string, number[]> = {
  'application/pdf': [0x25, 0x50, 0x44, 0x46],
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': [
    0x50, 0x4b, 0x03, 0x04,
  ],
  'image/jpeg': [0xff, 0xd8, 0xff],
  'image/png': [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
};

const reject = (code: string) => new BadRequestException({ code });

/**
 * Type first, then size, then content: the MIME type and the extension must be
 * allowed, and the file's leading bytes must match its declared type.
 */
export function assertDocument(file: {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}): void {
  const extensions = DOCUMENT_TYPES[file.mimetype];
  const name = file.originalname.toLowerCase();
  if (!extensions || !extensions.some((ext) => name.endsWith(ext))) {
    throw reject('document_type_invalid');
  }
  if (file.size > MAX_DOCUMENT_BYTES) throw reject('document_too_large');
  const signature = SIGNATURES[file.mimetype];
  if (!signature.every((byte, i) => file.buffer[i] === byte)) {
    throw reject('document_type_invalid');
  }
}

export function parseCategory(value: unknown): DocumentCategory {
  const found = DOCUMENT_CATEGORIES.find((c) => c === value);
  if (!found) throw reject('document_category_invalid');
  return found;
}
