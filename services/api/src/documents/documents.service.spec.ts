import { DataSource, Repository } from 'typeorm';
import { Actor } from '../access/permissions';
import { AuditEntry } from '../audit/audit-entry.entity';
import { Employee } from '../employees/employee.entity';
import { MAX_DOCUMENT_BYTES } from './document-input';
import { DocumentsService } from './documents.service';
import { RecordDocument } from './record-document.entity';
import { InMemoryDocumentStorage } from './testing/fakes';

const E1 = '11111111-1111-4111-8111-111111111111';
const E2 = '22222222-2222-4222-8222-222222222222';
const M1 = '33333333-3333-4333-8333-333333333333';
const hr: Actor = { id: 'u-hr', role: 'hr_admin', employeeId: M1 };
const employeeActor = (employeeId: string): Actor => ({
  id: 'u-e',
  role: 'employee',
  employeeId,
});
const managerActor = (employeeId: string): Actor => ({
  id: 'u-m',
  role: 'manager',
  employeeId,
});

const HEADERS: Record<string, string> = { 'application/pdf': '%PDF-1.4' };

const file = (originalname: string, mimetype: string, size: number) => ({
  originalname,
  mimetype,
  size,
  buffer: Buffer.concat([Buffer.from(HEADERS[mimetype] ?? ''), Buffer.alloc(size)]).subarray(
    0,
    size,
  ),
});
const pdf = (size: number) => file('contract.pdf', 'application/pdf', size);

describe('DocumentsService', () => {
  const setup = (failTransaction = false) => {
    const rows: RecordDocument[] = [];
    const saved: { entity: unknown; value: Record<string, unknown> }[] = [];
    const people: Partial<Employee>[] = [
      { id: E1, displayName: 'Ada' },
      { id: E2, displayName: 'Bo' },
      { id: M1, displayName: 'Hana HR' },
    ];
    const employees = {
      findOneBy: jest.fn(async ({ id }) => people.find((p) => p.id === id) ?? null),
    };
    const docs = {
      find: jest.fn(async ({ where }) =>
        rows
          .filter((r) => r.employeeId === where.employeeId)
          .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()),
      ),
      findOneBy: jest.fn(
        async ({ id, employeeId }) =>
          rows.find((r) => r.id === id && r.employeeId === employeeId) ?? null,
      ),
    };
    const manager = {
      save: jest.fn(async (entity, v) => {
        saved.push({ entity, value: v });
        if (entity === RecordDocument) {
          const row = { ...v, createdAt: new Date() } as RecordDocument;
          rows.push(row);
          return row;
        }
        return { ...v };
      }),
    };
    const dataSource = {
      transaction: jest.fn(async (fn) => {
        if (failTransaction) throw new Error('db down');
        return fn(manager);
      }),
    };
    const storage = new InMemoryDocumentStorage();
    const service = new DocumentsService(
      dataSource as unknown as DataSource,
      docs as unknown as Repository<RecordDocument>,
      employees as unknown as Repository<Employee>,
      storage,
    );
    const audit = () =>
      saved.filter((s) => s.entity === AuditEntry).map((s) => s.value);
    return { service, storage, rows, saved, audit };
  };

  const seed = async (s: ReturnType<typeof setup>, n = 4) => {
    for (let i = 0; i < n; i++) {
      await s.service.upload(hr, E1, { category: 'ID' }, pdf(10));
    }
  };

  it('stores an HR upload, lists it and audits it (AC1)', async () => {
    const { service, storage, audit } = setup();
    const d = await service.upload(
      hr,
      E1,
      { category: 'Contract' },
      pdf(412 * 1024),
    );
    expect(storage.objects.size).toBe(1);
    expect([...storage.objects.keys()][0]).toMatch(
      new RegExp(`^documents/${E1}/[0-9a-f-]{36}$`),
    );
    expect((await service.list(hr, E1)).documents.map((x) => x.id)).toContain(
      d.id,
    );
    expect(d).toMatchObject({
      fileName: 'contract.pdf',
      category: 'Contract',
      uploadedByName: 'Hana HR',
    });
    expect(d).not.toHaveProperty('storageKey');
    expect(audit()).toHaveLength(1);
    expect(audit()[0]).toMatchObject({
      entity: 'employee_document',
      action: 'create',
    });
  });

  it('accepts a file of exactly 10 MB (AC1)', async () => {
    const { service, storage } = setup();
    await service.upload(hr, E1, { category: 'ID' }, pdf(MAX_DOCUMENT_BYTES));
    expect(storage.objects.size).toBe(1);
  });

  it('lists every document to HR (AC2)', async () => {
    const s = setup();
    await seed(s);
    const r = await s.service.list(hr, E1);
    expect(r).toMatchObject({ scope: 'all', canUpload: true });
    expect(r.documents).toHaveLength(4);
  });

  it('lists an employee their own documents without upload (AC3)', async () => {
    const s = setup();
    await seed(s);
    const r = await s.service.list(employeeActor(E1), E1);
    expect(r).toMatchObject({ scope: 'own', canUpload: false });
    expect(r.documents).toHaveLength(4);
  });

  it("gives an employee an empty list on another's record (AC4)", async () => {
    const s = setup();
    await seed(s);
    expect(await s.service.list(employeeActor(E2), E1)).toEqual({
      scope: 'none',
      canUpload: false,
      documents: [],
    });
  });

  it('gives a manager an empty list, even for a report (AC5)', async () => {
    const s = setup();
    await seed(s);
    expect((await s.service.list(managerActor(M1), E1)).documents).toEqual([]);
  });

  it('gives an empty list for an unknown record to a non-HR caller', async () => {
    const s = setup();
    const r = await s.service.list(employeeActor(E2), 'not-a-uuid');
    expect(r).toEqual({ scope: 'none', canUpload: false, documents: [] });
  });

  it('answers not_found to HR for an unknown record', async () => {
    await expect(
      setup().service.list(hr, '44444444-4444-4444-8444-444444444444'),
    ).rejects.toMatchObject({ response: { code: 'not_found' } });
  });

  it.each([
    ['offer.xlsx', 'application/vnd.ms-excel'],
    ['run.exe', 'application/octet-stream'],
    ['notes.txt', 'text/plain'],
    ['pic.gif', 'image/gif'],
    ['contract.pdf', 'image/png'],
    ['contract', 'application/pdf'],
  ])('refuses %s and stores nothing (AC6)', async (name, type) => {
    const { service, storage, rows } = setup();
    await expect(
      service.upload(hr, E1, { category: 'ID' }, file(name, type, 10)),
    ).rejects.toMatchObject({ response: { code: 'document_type_invalid' } });
    expect(storage.objects.size).toBe(0);
    expect(rows).toHaveLength(0);
  });

  it('refuses a file one byte over 10 MB and stores nothing (AC7)', async () => {
    const { service, storage, rows } = setup();
    await expect(
      service.upload(hr, E1, { category: 'ID' }, pdf(MAX_DOCUMENT_BYTES + 1)),
    ).rejects.toMatchObject({ response: { code: 'document_too_large' } });
    expect(storage.objects.size).toBe(0);
    expect(rows).toHaveLength(0);
  });

  it('requires a file and a valid category', async () => {
    const { service, storage } = setup();
    await expect(
      service.upload(hr, E1, { category: 'ID' }, undefined),
    ).rejects.toMatchObject({ response: { code: 'document_file_required' } });
    await expect(
      service.upload(hr, E1, { category: 'Payslip' }, pdf(10)),
    ).rejects.toMatchObject({ response: { code: 'document_category_invalid' } });
    expect(storage.objects.size).toBe(0);
  });

  it('removes the stored object when the transaction fails', async () => {
    const { service, storage } = setup(true);
    await expect(
      service.upload(hr, E1, { category: 'ID' }, pdf(10)),
    ).rejects.toThrow('db down');
    expect(storage.objects.size).toBe(0);
  });

  it('downloads the bytes of a document on its own record only', async () => {
    const s = setup();
    const d = await s.service.upload(hr, E1, { category: 'ID' }, pdf(10));
    const got = await s.service.download(E1, d.id);
    expect(got.body).toHaveLength(10);
    await expect(s.service.download(E2, d.id)).rejects.toMatchObject({
      response: { code: 'not_found' },
    });
  });
});
