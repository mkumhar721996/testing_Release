import { DataSource } from 'typeorm';
import { AuditEntry } from '../audit/audit-entry.entity';
import { DefectAttachment } from './defect-attachment.entity';
import { Defect } from './defect.entity';
import { DefectsService } from './defects.service';
import { InMemoryDefectAttachmentStorage } from './testing/fakes';

describe('DefectsService', () => {
  const valid = {
    title: 'Checkout total wrong',
    description: 'Discount ignored',
    severity: 'High',
  };
  const upload = (name = 'a.png', size = 4) => ({
    originalname: name,
    mimetype: 'image/png',
    size,
    buffer: Buffer.alloc(size),
  });

  const setup = (failTransaction = false) => {
    const saved: { entity: unknown; value: Record<string, unknown> }[] = [];
    const manager = {
      save: jest.fn(async (entity, v) => {
        saved.push({ entity, value: v });
        return { ...v };
      }),
    };
    const dataSource = {
      transaction: jest.fn(async (fn) => {
        if (failTransaction) throw new Error('db down');
        return fn(manager);
      }),
    };
    const storage = new InMemoryDefectAttachmentStorage();
    const service = new DefectsService(
      dataSource as unknown as DataSource,
      storage,
    );
    const of = (e: unknown) =>
      saved.filter((s) => s.entity === e).map((s) => s.value);
    return { service, storage, of, dataSource };
  };

  it('saves the defect, attachments and an audit entry (AC1)', async () => {
    const { service, of, storage } = setup();
    const d = await service.report(valid, [upload('a.png'), upload('b.log')], 'u1');
    expect(d).toMatchObject({ status: 'open', severity: 'High', reporterUserId: 'u1' });
    expect(of(Defect)).toHaveLength(1);
    expect(of(DefectAttachment)).toHaveLength(2);
    expect(of(DefectAttachment)[0]).toMatchObject({ name: 'a.png', sizeBytes: 4 });
    expect(of(AuditEntry)).toEqual([
      expect.objectContaining({ entity: 'defect', action: 'create', actorUserId: 'u1' }),
    ]);
    expect(storage.objects.size).toBe(2);
    expect([...storage.objects.keys()][0]).toMatch(new RegExp(`^defects/${d.id}/`));
  });

  it('stores nothing when validation fails (AC12, AC19)', async () => {
    const { service, of, storage, dataSource } = setup();
    await expect(service.report({ ...valid, title: '' }, [upload()], 'u1')).rejects.toMatchObject({
      response: { code: 'title_required' },
    });
    await expect(
      service.report(valid, [upload('run.exe')], 'u1'),
    ).rejects.toMatchObject({ response: { code: 'attachment_type_invalid' } });
    expect(dataSource.transaction).not.toHaveBeenCalled();
    expect(of(Defect)).toHaveLength(0);
    expect(storage.objects.size).toBe(0);
  });

  it('removes uploaded files and rethrows when the transaction fails (AC17)', async () => {
    const { service, storage } = setup(true);
    await expect(service.report(valid, [upload(), upload('b.png')], 'u1')).rejects.toThrow('db down');
    expect(storage.objects.size).toBe(0);
  });
});
