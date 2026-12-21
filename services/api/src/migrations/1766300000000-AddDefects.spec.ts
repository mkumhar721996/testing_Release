import { QueryRunner } from 'typeorm';
import { AddDefects1766300000000 } from './1766300000000-AddDefects';

function recorder() {
  const sql: string[] = [];
  const runner = {
    query: (statement: string) => {
      sql.push(statement);
      return Promise.resolve();
    },
  } as unknown as QueryRunner;
  return { sql, runner };
}

describe('AddDefects migration', () => {
  it('adds employees.teamId and creates teams, defects and defect_comments', async () => {
    const { sql, runner } = recorder();
    await new AddDefects1766300000000().up(runner);
    const all = sql.join('\n');
    expect(all).toMatch(
      /ALTER TABLE "employees" ADD COLUMN IF NOT EXISTS "teamId" uuid/,
    );
    expect(all).toMatch(/CREATE TABLE IF NOT EXISTS "teams"/);
    expect(all).toMatch(/CREATE TABLE IF NOT EXISTS "defects"/);
    expect(all).toMatch(/CREATE TABLE IF NOT EXISTS "defect_comments"/);
  });

  it('down drops what up created', async () => {
    const { sql, runner } = recorder();
    await new AddDefects1766300000000().down(runner);
    const all = sql.join('\n');
    expect(all).toMatch(/DROP TABLE IF EXISTS "defect_comments"/);
    expect(all).toMatch(/DROP TABLE IF EXISTS "defects"/);
    expect(all).toMatch(/DROP TABLE IF EXISTS "teams"/);
    expect(all).toMatch(/DROP COLUMN IF EXISTS "teamId"/);
  });
});
