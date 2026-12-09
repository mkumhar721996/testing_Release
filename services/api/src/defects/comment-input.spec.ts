import { BadRequestException } from '@nestjs/common';
import { parseCommentBody } from './comment-input';

describe('parseCommentBody', () => {
  it.each(['', '   ', '\n\t', undefined, null, 42])(
    'refuses %p as empty (AC7)',
    (v) => {
      expect(() => parseCommentBody(v)).toThrow(BadRequestException);
      try {
        parseCommentBody(v);
      } catch (e) {
        expect((e as BadRequestException).getResponse()).toMatchObject({
          code: 'comment_empty',
        });
      }
    },
  );

  it('trims a valid comment', () => {
    expect(parseCommentBody('  Repro on build 412 ')).toBe(
      'Repro on build 412',
    );
  });
});
