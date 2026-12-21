import { BadRequestException } from '@nestjs/common';
import { parseCommentBody } from './comment-input';

const refusal = (input: unknown) => {
  try {
    parseCommentBody(input);
  } catch (err) {
    return err;
  }
  return undefined;
};

describe('parseCommentBody', () => {
  it.each([['   '], [''], [undefined], [42], [null]])(
    'refuses %j as an empty comment (AC7)',
    (input) => {
      const err = refusal(input);
      expect(err).toBeInstanceOf(BadRequestException);
      expect((err as BadRequestException).getResponse()).toMatchObject({
        code: 'comment_empty',
      });
    },
  );

  it('trims the text', () => {
    expect(parseCommentBody('  hello ')).toBe('hello');
  });
});
