import { BadRequestException } from '@nestjs/common';

// "10 MB means 1,048,576 bytes" (reviewer reply); not the receipts limit.
export const MAX_ATTACHMENT_BYTES = 1_048_576;
export const MAX_ATTACHMENTS = 5;
export const DEFECT_SEVERITIES = ['Critical', 'High', 'Medium', 'Low'] as const;

/**
 * The one accepted-type rule, identical on the Web App (defectRules.ts): the
 * lower-cased final extension must be listed. The MIME type is not consulted
 * because browsers report .log and Office files inconsistently.
 */
export const ATTACHMENT_EXTENSIONS = [
  'png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'svg',
  'pdf', 'txt', 'log',
  'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx',
];

export type DefectSeverity = (typeof DEFECT_SEVERITIES)[number];

export interface DefectInput {
  title: unknown;
  description: unknown;
  steps?: unknown;
  severity: unknown;
}

export interface DefectFields {
  title: string;
  description: string;
  steps: string | null;
  severity: DefectSeverity;
}

const reject = (code: string) => new BadRequestException({ code });

const text = (value: unknown): string =>
  typeof value === 'string' ? value.trim() : '';

export function parseDefect(body: unknown): DefectFields {
  const raw = (body ?? {}) as Record<string, unknown>;
  const title = text(raw.title);
  if (!title) throw reject('title_required');
  const description = text(raw.description);
  if (!description) throw reject('description_required');
  const severity = DEFECT_SEVERITIES.find((s) => s === raw.severity);
  if (!severity) throw reject('severity_invalid');
  return { title, description, steps: text(raw.steps) || null, severity };
}

const extensionOf = (name: string): string => {
  const dot = name.lastIndexOf('.');
  return dot < 0 ? '' : name.slice(dot + 1).toLowerCase();
};

export function assertAttachments(
  files: { originalname: string; mimetype: string; size: number }[],
): void {
  if (files.length > MAX_ATTACHMENTS) throw reject('too_many_attachments');
  for (const file of files) {
    if (!ATTACHMENT_EXTENSIONS.includes(extensionOf(file.originalname))) {
      throw reject('attachment_type_invalid');
    }
    if (file.size > MAX_ATTACHMENT_BYTES) throw reject('attachment_too_large');
  }
}
