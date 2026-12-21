import { getMetadataArgsStorage, QueryRunner } from 'typeorm';
import { DefectAttachment } from '../defects/defect-attachment.entity';
import { Defect } from '../defects/defect.entity';
import { CreateDefects1766000000000 } from './1766000000000-CreateDefects';

const recorder = () => {
  const sql: string[] = [];
  const q = { query: jest.fn(async (s: string) => void sql.push(s)) };
  return { sql, q: q as unknown as QueryRunner };
};

describe('CreateDefects1766000000000', () => {
  it('creates both tables and the index idempotently, then drops them', async () => {
    const up = recorder();
    await new CreateDefects1766000000000().up(up.q);
    expect(up.sql[0]).toMatch(/CREATE TABLE IF NOT EXISTS "defects"/);
    expect(up.sql[1]).toMatch(/CREATE TABLE IF NOT EXISTS "defect_attachments"/);
    expect(up.sql[2]).toMatch(/CREATE INDEX IF NOT EXISTS "IDX_defect_attachments_defectId"/);

    const down = recorder();
    await new CreateDefects1766000000000().down(down.q);
    expect(down.sql).toEqual([
      expect.stringMatching(/DROP TABLE IF EXISTS "defect_attachments"/),
      expect.stringMatching(/DROP TABLE IF EXISTS "defects"/),
    ]);
  });

  it.each([
    [Defect, 0],
    [DefectAttachment, 1],
  ])('names every column of %p', async (entity, sqlIndex) => {
    const { sql, q } = recorder();
    await new CreateDefects1766000000000().up(q);
    const columns = getMetadataArgsStorage()
      .columns.filter((c) => c.target === entity)
      .map((c) => c.propertyName);
    expect(columns.length).toBeGreaterThan(0);
    for (const name of columns) expect(sql[sqlIndex]).toContain(`"${name}"`);
  });
});
