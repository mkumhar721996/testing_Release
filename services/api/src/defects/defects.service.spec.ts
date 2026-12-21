import { NotFoundException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { DataSource } from 'typeorm';
import { Actor } from '../access/permissions';
import { AuditEntry } from '../audit/audit-entry.entity';
import { FakeClock } from '../auth/testing/fakes';
import { Employee } from '../employees/employee.entity';
import { DefectComment } from './defect-comment.entity';
import { Defect } from './defect.entity';
import { DefectsService } from './defects.service';
import { Team } from './team.entity';

type Row = Record<string, unknown>;

/** In-memory stand-in for the slice of EntityManager the service uses. */
const fakeDataSource = (rows: Map<unknown, Row[]>, failAudit: boolean) => {
  const table = (entity: unknown) => {
    if (!rows.has(entity)) rows.set(entity, []);
    return rows.get(entity)!;
  };
  const manager = {
    findOneBy: async (entity: unknown, where: Row) =>
      table(entity).find((r) =>
        Object.entries(where).every(([k, v]) => r[k] === v),
      ) ?? null,
    find: async (
      entity: unknown,
      opts: { where: Row; order?: Record<string, 'ASC' | 'DESC'> },
    ) =>
      table(entity)
        .filter((r) => Object.entries(opts.where).every(([k, v]) => r[k] === v))
        .sort(
          (a, b) =>
            (a.createdAt as Date).getTime() - (b.createdAt as Date).getTime(),
        ),
    save: async (entity: unknown, value: Row) => {
      if (entity === AuditEntry && failAudit) throw new Error('audit down');
      const saved = { id: randomUUID(), ...value };
      table(entity).push(saved);
      return saved;
    },
  };
  return {
    manager,
    transaction: async (fn: (em: typeof manager) => unknown) => {
      const before = new Map([...rows].map(([k, v]) => [k, [...v]]));
      try {
        return await fn(manager);
      } catch (err) {
        rows.clear();
        before.forEach((v, k) => rows.set(k, v));
        throw err;
      }
    },
  };
};

describe('DefectsService', () => {
  const setup = (failAudit = false) => {
    const rows = new Map<unknown, Row[]>();
    const clock = new FakeClock(new Date('2026-12-09T14:05:00Z'));
    const ds = fakeDataSource(rows, failAudit);
    const service = new DefectsService(ds as unknown as DataSource, clock);
    const add = (entity: unknown, row: Row) => {
      const full = { id: randomUUID(), createdAt: new Date(0), ...row };
      if (!rows.has(entity)) rows.set(entity, []);
      rows.get(entity)!.push(full);
      return full;
    };
    const records = add(Team, { name: 'Records team', products: ['Records'] });
    add(Employee, {
      id: 'e1',
      userId: 'u1',
      displayName: 'Dana Okafor',
      teamId: records.id,
    });
    const defect = (id: string, product = 'Records', status = 'In Progress') =>
      add(Defect, { id, number: `DEF-${id}`, product, status });
    defect('d1');
    defect('d2');
    const actor: Actor = { id: 'u1', role: 'employee', employeeId: 'e1' };
    const stored = (entity: unknown) => rows.get(entity) ?? [];
    return { service, clock, actor, defect, add, stored };
  };

  it('lists a posted comment on its defect (AC1)', async () => {
    const { service, actor } = setup();
    await service.addComment('d1', 'Looks fixed', actor);
    const record = await service.getRecord('d1', actor);
    expect(record.comments).toHaveLength(1);
    expect(record.comments[0].body).toBe('Looks fixed');
  });

  it('names the signed-in person for the composer hint', async () => {
    const { service, actor } = setup();
    expect((await service.getRecord('d1', actor)).viewerName).toBe(
      'Dana Okafor',
    );
  });

  it('stores the author name and the time written (AC2, AC3)', async () => {
    const { service, actor } = setup();
    const comment = await service.addComment('d1', 'Looks fixed', actor);
    expect(comment).toMatchObject({
      authorName: 'Dana Okafor',
      createdAt: new Date('2026-12-09T14:05:00Z'),
    });
  });

  it('lists two comments oldest first (AC4)', async () => {
    const { service, clock, actor } = setup();
    await service.addComment('d1', 'first', actor);
    clock.advance(60_000);
    await service.addComment('d1', 'second', actor);
    const record = await service.getRecord('d1', actor);
    expect(record.comments.map((c) => c.body)).toEqual(['first', 'second']);
  });

  it('keeps a comment off other defects (AC5)', async () => {
    const { service, actor } = setup();
    await service.addComment('d1', 'only here', actor);
    expect((await service.getRecord('d2', actor)).comments).toEqual([]);
  });

  it('accepts a comment on a Closed defect (AC9)', async () => {
    const { service, actor, defect } = setup();
    defect('d3', 'Records', 'Closed');
    const comment = await service.addComment('d3', 'Verified', actor);
    expect(comment.body).toBe('Verified');
  });

  it('writes the audit entry with the comment, or neither (ADR-0028)', async () => {
    const ok = setup();
    await ok.service.addComment('d1', 'hello', ok.actor);
    expect(ok.stored(AuditEntry)).toEqual([
      expect.objectContaining({ action: 'create', entity: 'defect_comment' }),
    ]);

    const broken = setup(true);
    await expect(
      broken.service.addComment('d1', 'hello', broken.actor),
    ).rejects.toThrow('audit down');
    expect(broken.stored(DefectComment)).toHaveLength(0);
  });

  it('hides a defect of a product the team does not own (AC6)', async () => {
    const { service, actor, defect, stored } = setup();
    defect('p1', 'Payroll');
    for (const call of [
      () => service.getRecord('p1', actor),
      () => service.addComment('p1', 'hi', actor),
    ]) {
      await expect(call()).rejects.toMatchObject({
        constructor: NotFoundException,
        response: { code: 'defect_not_found' },
      });
    }
    expect(stored(DefectComment)).toHaveLength(0);
  });

  it('gives an unknown defect the identical refusal, and no defect to a user without a team', async () => {
    const { service, actor } = setup();
    const unowned = await service.getRecord('nope', actor).catch((e) => e);
    expect(unowned).toBeInstanceOf(NotFoundException);
    expect(unowned.getResponse()).toEqual({ code: 'defect_not_found' });

    const teamless: Actor = { ...actor, employeeId: null };
    await expect(service.getRecord('d1', teamless)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
