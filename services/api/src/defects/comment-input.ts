import { BadRequestException } from '@nestjs/common';

export const COMMENT_EMPTY = 'comment_empty';

/** The trimmed comment text; throws `comment_empty` for a missing or blank body. */
export function parseCommentBody(input: unknown): string {
  const text = typeof input === 'string' ? input.trim() : '';
  if (!text) throw new BadRequestException({ code: COMMENT_EMPTY });
  return text;
}
