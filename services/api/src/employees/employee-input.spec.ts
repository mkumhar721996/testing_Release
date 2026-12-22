import { parseContactInput, parseEmployeeInput } from './employee-input';

const codeOf = (fn: () => unknown) => {
  try {
    fn();
  } catch (err) {
    return (err as { getResponse: () => { code: string } }).getResponse().code;
  }
  return null;
};

const createBody = {
  displayName: 'Priya Shah',
  jobTitle: 'Recruiter',
  department: 'People',
  managerId: '11111111-1111-4111-8111-111111111111',
  payAnnual: 52000,
  contactEmail: 'priya@example.com',
  phone: '+44 20 7946 0188',
};

describe('parseContactInput', () => {
  it('accepts the three contact fields, trimmed and lower-cased email', () => {
    expect(
      parseContactInput({
        contactEmail: ' Priya@Example.com ',
        phone: '+44 7700 900188',
        address: ' 14 Alder Court ',
      }),
    ).toEqual({
      contactEmail: 'priya@example.com',
      phone: '+44 7700 900188',
      address: '14 Alder Court',
    });
  });

  it.each(['jobTitle', 'department', 'managerId', 'payAnnual', 'displayName'])(
    'refuses %s as not editable (AC5)',
    (key) => {
      expect(codeOf(() => parseContactInput({ [key]: 'x' }))).toBe(
        'field_not_editable',
      );
    },
  );

  it('refuses a body mixing contact and non-contact keys', () => {
    expect(
      codeOf(() => parseContactInput({ phone: '1', jobTitle: 'CEO' })),
    ).toBe('field_not_editable');
  });

  it('refuses an empty body', () => {
    expect(codeOf(() => parseContactInput({}))).toBe('no_changes');
  });

  it('refuses a malformed email (AC9)', () => {
    expect(codeOf(() => parseContactInput({ contactEmail: 'priya@example' }))).toBe(
      'contact_email_invalid',
    );
  });

  it('refuses cleared contact fields (AC12)', () => {
    expect(codeOf(() => parseContactInput({ phone: '' }))).toBe('phone_invalid');
    expect(codeOf(() => parseContactInput({ address: '  ' }))).toBe(
      'address_invalid',
    );
    expect(codeOf(() => parseContactInput({ contactEmail: '' }))).toBe(
      'contact_email_invalid',
    );
  });
});

describe('parseEmployeeInput address', () => {
  it('create without an address passes and has no address field', () => {
    const fields = parseEmployeeInput(createBody, ['People'], 'create');
    expect(fields).not.toHaveProperty('address');
  });

  it('create with a blank address is refused', () => {
    expect(
      codeOf(() =>
        parseEmployeeInput({ ...createBody, address: '' }, ['People'], 'create'),
      ),
    ).toBe('address_invalid');
  });
});
