import {
  assertAttachments,
  DEFECT_SEVERITIES,
  MAX_ATTACHMENT_BYTES,
  MAX_ATTACHMENTS,
  parseDefect,
} from './defect-input';

const file = (originalname: string, size = 10) => ({
  originalname,
  mimetype: 'application/octet-stream',
  size,
});
const valid = { title: 'Checkout total wrong', description: 'Discount ignored', severity: 'High' };

const codeOf = (fn: () => unknown) => {
  try {
    fn();
  } catch (e) {
    return (e as { getResponse: () => { code: string } }).getResponse().code;
  }
  return undefined;
};

describe('defect input rules', () => {
  it('uses 1,048,576 bytes and 5 files', () => {
    expect(MAX_ATTACHMENT_BYTES).toBe(1_048_576);
    expect(MAX_ATTACHMENTS).toBe(5);
  });

  it('offers the four severities (AC5)', () => {
    expect([...DEFECT_SEVERITIES]).toEqual(['Critical', 'High', 'Medium', 'Low']);
    expect(codeOf(() => parseDefect({ ...valid, severity: 'Urgent' }))).toBe('severity_invalid');
  });

  it('trims and returns only known fields (AC15)', () => {
    const f = parseDefect({ ...valid, title: '  T  ', project: 'p', release: 'r' });
    expect(f).toEqual({ title: 'T', description: 'Discount ignored', steps: null, severity: 'High' });
  });

  it.each([
    ['title', 'title_required'],
    ['description', 'description_required'],
    ['severity', 'severity_invalid'],
  ])('refuses an empty %s (AC19)', (field, code) => {
    expect(codeOf(() => parseDefect({ ...valid, [field]: '' }))).toBe(code);
    expect(codeOf(() => parseDefect({ ...valid, [field]: undefined }))).toBe(code);
  });

  it('treats a whitespace-only title as empty', () => {
    expect(codeOf(() => parseDefect({ ...valid, title: '   ' }))).toBe('title_required');
  });

  it.each([
    'shot.png', 'photo.JPG', 'a.gif', 'a.webp', 'a.bmp', 'a.svg', 'r.pdf', 'n.txt',
    'app.log', 'd.doc', 'd.docx', 's.xls', 's.xlsx', 'p.ppt', 'p.pptx',
  ])('accepts %s (AC6)', (name) => {
    expect(() => assertAttachments([file(name)])).not.toThrow();
  });

  it.each(['run.exe', 'a.zip', 'v.mp4', 'x.html', 'noext', 'x.png.exe'])(
    'refuses %s (AC9)',
    (name) => {
      expect(codeOf(() => assertAttachments([file(name)]))).toBe('attachment_type_invalid');
    },
  );

  it('accepts 5 files and refuses a 6th (AC7, AC8)', () => {
    const five = Array.from({ length: 5 }, (_, i) => file(`f${i}.png`));
    expect(() => assertAttachments(five)).not.toThrow();
    expect(codeOf(() => assertAttachments([...five, file('g.png')]))).toBe('too_many_attachments');
  });

  it('refuses one byte over and accepts the exact limit (AC10, AC11)', () => {
    expect(() => assertAttachments([file('a.pdf', 1_048_576)])).not.toThrow();
    expect(codeOf(() => assertAttachments([file('a.pdf', 1_048_577)]))).toBe('attachment_too_large');
  });
});
