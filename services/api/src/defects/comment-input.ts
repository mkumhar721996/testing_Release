import { BadRequestException } from '@nestjs/common';

/** The trimmed comment text; refuses a missing, non-text or blank body. */
export function parseCommentBody(input: unknown): string {
  const text = typeof input === 'string' ? input.trim() : '';
  if (!text) throw new BadRequestException({ code: 'comment_empty' });
  return text;
}
