import { BadRequestException } from '@nestjs/common';
import { parseCommentBody } from './comment-input';

describe('parseCommentBody', () => {
  const codeOf = (input: unknown) => {
    try {
      parseCommentBody(input);
    } catch (err) {
      return (err as BadRequestException).getResponse();
    }
    return null;
  };

  it.each([['   '], [undefined], [42], [''], [null]])(
    'refuses %p as an empty comment (AC7)',
    (input) => {
      expect(() => parseCommentBody(input)).toThrow(BadRequestException);
      expect(codeOf(input)).toMatchObject({ code: 'comment_empty' });
    },
  );

  it('trims the text', () => {
    expect(parseCommentBody('  hello ')).toBe('hello');
  });
});
