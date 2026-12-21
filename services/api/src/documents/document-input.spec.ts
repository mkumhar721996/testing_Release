import {
  assertDocument,
  MAX_DOCUMENT_BYTES,
  parseCategory,
} from './document-input';

const DOCX =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

describe('assertDocument', () => {
  it.each([
    ['a.pdf', 'application/pdf'],
    ['a.docx', DOCX],
    ['a.jpg', 'image/jpeg'],
    ['a.jpeg', 'image/jpeg'],
    ['A.PNG', 'image/png'],
  ])('accepts %s at exactly 10 MB (AC1)', (name, type) => {
    expect(() =>
      assertDocument({
        originalname: name,
        mimetype: type,
        size: MAX_DOCUMENT_BYTES,
      }),
    ).not.toThrow();
  });

  it.each([
    ['offer.xlsx', 'application/vnd.ms-excel'],
    ['run.exe', 'application/octet-stream'],
    ['notes.txt', 'text/plain'],
    ['pic.gif', 'image/gif'],
    ['contract.pdf', 'image/png'],
    ['contract', 'application/pdf'],
  ])('refuses %s (%s) as a type (AC6)', (name, type) => {
    expect(() =>
      assertDocument({ originalname: name, mimetype: type, size: 10 }),
    ).toThrow(expect.objectContaining({ response: { code: 'document_type_invalid' } }));
  });

  it('refuses a file one byte over 10 MB (AC7)', () => {
    expect(() =>
      assertDocument({
        originalname: 'a.pdf',
        mimetype: 'application/pdf',
        size: MAX_DOCUMENT_BYTES + 1,
      }),
    ).toThrow(expect.objectContaining({ response: { code: 'document_too_large' } }));
  });

  it('checks the type before the size', () => {
    expect(() =>
      assertDocument({
        originalname: 'a.xlsx',
        mimetype: 'application/vnd.ms-excel',
        size: MAX_DOCUMENT_BYTES + 1,
      }),
    ).toThrow(expect.objectContaining({ response: { code: 'document_type_invalid' } }));
  });
});

describe('parseCategory', () => {
  it('accepts the three categories', () => {
    expect(parseCategory('Contract')).toBe('Contract');
    expect(parseCategory('ID')).toBe('ID');
    expect(parseCategory('Certificate')).toBe('Certificate');
  });

  it('refuses anything else', () => {
    expect(() => parseCategory('Payslip')).toThrow(
      expect.objectContaining({ response: { code: 'document_category_invalid' } }),
    );
    expect(() => parseCategory(undefined)).toThrow();
  });
});
