import { NotFoundException } from '@nestjs/common';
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

/** A tiny in-memory stand-in for the entity manager; a failed transaction drops its writes. */
class FakeManager {
  tables = new Map<unknown, Row[]>();
  private seq = 0;

  rows(entity: unknown): Row[] {
    if (!this.tables.has(entity)) this.tables.set(entity, []);
    return this.tables.get(entity)!;
  }
  async findOneBy(entity: unknown, where: Row) {
    return (
      this.rows(entity).find((r) =>
        Object.entries(where).every(([k, v]) => r[k] === v),
      ) ?? null
    );
  }
  async find(entity: unknown, opts: { where: Row }) {
    return this.rows(entity).filter((r) =>
      Object.entries(opts.where).every(([k, v]) => r[k] === v),
    );
  }
  async save(entity: unknown, value: Row) {
    const row = { id: `row${++this.seq}`, ...value };
    this.rows(entity).push(row);
    return row;
  }
  snapshot() {
    return new Map([...this.tables].map(([k, v]) => [k, [...v]]));
  }
}

describe('DefectsService', () => {
  const actor: Actor = { id: 'u1', role: 'employee', employeeId: 'e1' };
  const clockTime = new Date('2026-12-09T14:05:00Z');

  const setup = (failAudit = false) => {
    const manager = new FakeManager();
    manager.rows(Team).push(
      { id: 't1', name: 'Records team', products: ['Records'] },
      { id: 't2', name: 'Payroll team', products: ['Payroll'] },
    );
    manager.rows(Employee).push(
      { id: 'e1', userId: 'u1', displayName: 'Dana Okafor', teamId: 't1' },
      { id: 'e2', userId: 'u2', displayName: 'No Team', teamId: null },
    );
    manager.rows(Defect).push(
      { id: 'd1', number: 'DEF-1', product: 'Records', status: 'New' },
      { id: 'd2', number: 'DEF-2', product: 'Records', status: 'Closed' },
      { id: 'd3', number: 'DEF-3', product: 'Payroll', status: 'New' },
    );
    const dataSource = {
      manager,
      transaction: jest.fn(async (fn) => {
        const before = manager.snapshot();
        try {
          const tx = Object.create(manager) as FakeManager;
          tx.save = async (entity, value) => {
            if (failAudit && entity === AuditEntry) throw new Error('db down');
            return manager.save(entity, value);
          };
          return await fn(tx);
        } catch (err) {
          manager.tables = before;
          throw err;
        }
      }),
    };
    const clock = new FakeClock(clockTime);
    const service = new DefectsService(
      dataSource as unknown as DataSource,
      clock,
    );
    return { service, manager, clock };
  };

  const codeOf = async (p: Promise<unknown>) => {
    try {
      await p;
    } catch (err) {
      expect(err).toBeInstanceOf(NotFoundException);
      return (err as NotFoundException).getResponse();
    }
    throw new Error('expected a NotFoundException');
  };

  it('lists a posted comment on its defect (AC1)', async () => {
    const { service } = setup();
    await service.addComment('d1', 'Looks fixed', actor);
    const record = await service.getRecord('d1', actor);
    expect(record.comments).toHaveLength(1);
    expect(record.comments[0].body).toBe('Looks fixed');
    expect(record.defect.number).toBe('DEF-1');
    expect(record.viewerName).toBe('Dana Okafor');
  });

  it('stores the author name and the time written (AC2, AC3)', async () => {
    const { service } = setup();
    const c = await service.addComment('d1', 'Hi', actor);
    expect(c.authorName).toBe('Dana Okafor');
    expect(c.createdAt).toEqual(clockTime);
  });

  it('lists two comments oldest first (AC4)', async () => {
    const { service, clock } = setup();
    await service.addComment('d1', 'first', actor);
    clock.set(new Date('2026-12-09T15:00:00Z'));
    await service.addComment('d1', 'second', actor);
    const { comments } = await service.getRecord('d1', actor);
    expect(comments.map((c) => c.body)).toEqual(['first', 'second']);
  });

  it('keeps a comment off other defects (AC5)', async () => {
    const { service } = setup();
    await service.addComment('d1', 'only here', actor);
    expect((await service.getRecord('d2', actor)).comments).toEqual([]);
  });

  it('accepts a comment on a Closed defect (AC9)', async () => {
    const { service } = setup();
    const c = await service.addComment('d2', 'Still happens', actor);
    expect(c.body).toBe('Still happens');
    expect(c.defectId).toBe('d2');
  });

  it('writes one create audit entry with the comment (ADR-0028)', async () => {
    const { service, manager } = setup();
    await service.addComment('d1', 'Audited', actor);
    expect(manager.rows(AuditEntry)).toEqual([
      expect.objectContaining({
        actorUserId: 'u1',
        entity: 'defect_comment',
        action: 'create',
      }),
    ]);
  });

  it('leaves no comment when the audit write fails (ADR-0028)', async () => {
    const { service, manager } = setup(true);
    await expect(service.addComment('d1', 'Lost', actor)).rejects.toThrow(
      'db down',
    );
    expect(manager.rows(DefectComment)).toHaveLength(0);
  });

  it('hides an unowned defect and its comments with the same 404 as an unknown one (AC6)', async () => {
    const { service, manager } = setup();
    manager.rows(DefectComment).push({
      id: 'c9',
      defectId: 'd3',
      body: 'secret',
      authorName: 'x',
      createdAt: clockTime,
    });
    const unowned = await codeOf(service.getRecord('d3', actor));
    expect(unowned).toMatchObject({ code: 'defect_not_found' });
    expect(await codeOf(service.addComment('d3', 'nope', actor))).toEqual(
      unowned,
    );
    expect(await codeOf(service.getRecord('missing', actor))).toEqual(unowned);
    expect(manager.rows(DefectComment)).toHaveLength(1);
    expect(manager.rows(AuditEntry)).toHaveLength(0);
  });

  it('shows no defect to an actor without a team (AC6)', async () => {
    const { service } = setup();
    const teamless: Actor = { id: 'u2', role: 'employee', employeeId: 'e2' };
    await codeOf(service.getRecord('d1', teamless));
    const nobody: Actor = { id: 'u3', role: 'employee', employeeId: null };
    await codeOf(service.getRecord('d1', nobody));
  });
});
