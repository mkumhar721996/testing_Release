import { NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { Actor } from '../access/permissions';
import { AuditEntry } from '../audit/audit-entry.entity';
import { Employee } from '../employees/employee.entity';
import { DefectComment } from './defect-comment.entity';
import { Defect } from './defect.entity';
import { DefectsService } from './defects.service';
import { Team } from './team.entity';

const DEFECT_A = '00000000-0000-4000-8000-00000000000a';
const DEFECT_B = '00000000-0000-4000-8000-00000000000b';
const CLOSED = '00000000-0000-4000-8000-0000000000c1';
const PAYROLL = '00000000-0000-4000-8000-0000000000d1';

const defect = (id: string, over: Partial<Defect> = {}): Defect =>
  ({
    id,
    number: 7,
    title: 'Crash on save',
    product: 'Records',
    status: 'New',
    severity: 'High',
    component: 'Editor',
    environment: null,
    reporterName: 'Priya Nair',
    ownerName: null,
    createdAt: new Date('2026-12-01T10:00:00Z'),
    ...over,
  }) as Defect;

const comment = (defectId: string, body: string, at: string, id: string) =>
  ({
    id,
    defectId,
    body,
    authorName: 'Priya Nair',
    authorUserId: 'u9',
    createdAt: new Date(at),
  }) as DefectComment;

describe('DefectsService', () => {
  const actor: Actor = { id: 'u1', role: 'employee', employeeId: 'e1' };

  const setup = (
    employee: Partial<Employee> | null = {
      id: 'e1',
      displayName: 'Dana Okafor',
      teamId: 't1',
    },
    failAudit = false,
  ) => {
    const defects = [
      defect(DEFECT_A),
      defect(DEFECT_B, { number: 8 }),
      defect(CLOSED, { number: 9, status: 'Closed' }),
      defect(PAYROLL, { number: 10, product: 'Payroll' }),
    ];
    const comments = [
      comment(DEFECT_A, 'Second', '2026-12-02T10:00:00Z', 'c2'),
      comment(DEFECT_A, 'First', '2026-12-01T10:00:00Z', 'c1'),
      comment(DEFECT_B, 'Only on B', '2026-12-01T11:00:00Z', 'c3'),
    ];
    const saved: { entity: unknown; value: Record<string, unknown> }[] = [];
    const manager = {
      save: jest.fn(async (entity, v) => {
        if (failAudit && entity === AuditEntry) throw new Error('db down');
        const value = { id: 'new-id', createdAt: new Date(), ...v };
        saved.push({ entity, value });
        return value;
      }),
    };
    const repos = new Map<unknown, unknown>([
      [
        Defect,
        {
          findOneBy: async ({ id }: { id: string }) =>
            defects.find((d) => d.id === id) ?? null,
        },
      ],
      [Employee, { findOneBy: async () => employee as Employee | null }],
      [
        Team,
        {
          findOneBy: async ({ id }: { id: string }) =>
            id === 't1'
              ? { id: 't1', name: 'Core', products: ['Records'] }
              : null,
        },
      ],
      [
        DefectComment,
        {
          find: async ({ where }: { where: { defectId: string } }) =>
            comments
              .filter((c) => c.defectId === where.defectId)
              .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime()),
        },
      ],
    ]);
    const dataSource = {
      getRepository: (e: unknown) => repos.get(e),
      transaction: jest.fn(async (fn) => fn(manager)),
    };
    const service = new DefectsService(dataSource as unknown as DataSource);
    const savedOf = (entity: unknown) =>
      saved.filter((s) => s.entity === entity).map((s) => s.value);
    return { service, savedOf };
  };

  it('posts a comment with author and time, and audits it (AC1-3)', async () => {
    const { service, savedOf } = setup();
    const c = await service.addComment(DEFECT_A, 'Repro on build 412', actor);
    expect(savedOf(DefectComment)).toEqual([
      expect.objectContaining({
        defectId: DEFECT_A,
        body: 'Repro on build 412',
        authorName: 'Dana Okafor',
        authorUserId: 'u1',
      }),
    ]);
    expect(c).toMatchObject({
      author: 'Dana Okafor',
      body: 'Repro on build 412',
    });
    expect(Number.isNaN(Date.parse(c.at))).toBe(false);
    expect(savedOf(AuditEntry)).toEqual([
      expect.objectContaining({
        entity: 'defect_comment',
        action: 'create',
        actorUserId: 'u1',
      }),
    ]);
  });

  it('fails the whole post when the audit write fails (ADR-0028)', async () => {
    const { service } = setup(undefined, true);
    await expect(service.addComment(DEFECT_A, 'hi', actor)).rejects.toThrow(
      'db down',
    );
  });

  it('lists both comments oldest first, and only that defect’s (AC4, AC5)', async () => {
    const { service } = setup();
    const a = await service.getRecord(DEFECT_A, actor);
    expect(a.comments.map((c) => c.body)).toEqual(['First', 'Second']);
    expect(a.comments[0]).toMatchObject({ author: 'Priya Nair' });
    expect(a.viewer).toBe('Dana Okafor');
    const b = await service.getRecord(DEFECT_B, actor);
    expect(b.comments.map((c) => c.body)).toEqual(['Only on B']);
  });

  it('answers not found for a defect of a product the team does not own (AC6)', async () => {
    const { service, savedOf } = setup();
    await expect(service.getRecord(PAYROLL, actor)).rejects.toMatchObject({
      response: { code: 'defect_not_found' },
    });
    await expect(
      service.addComment(PAYROLL, 'hi', actor),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(savedOf(DefectComment)).toHaveLength(0);
  });

  it('answers not found for an unknown defect, no employee or no team (AC6)', async () => {
    await expect(
      setup().service.getRecord('00000000-0000-4000-8000-000000000999', actor),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      setup().service.getRecord(DEFECT_A, { ...actor, employeeId: null }),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      setup({ id: 'e1', displayName: 'X', teamId: null }).service.getRecord(
        DEFECT_A,
        actor,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('refuses an empty comment and writes nothing (AC7, AC8)', async () => {
    const { service, savedOf } = setup();
    await expect(
      service.addComment(DEFECT_A, '   ', actor),
    ).rejects.toMatchObject({ response: { code: 'comment_empty' } });
    expect(savedOf(DefectComment)).toHaveLength(0);
    expect(savedOf(AuditEntry)).toHaveLength(0);
  });

  it('accepts a comment on a Closed defect (AC9)', async () => {
    const { service } = setup();
    await expect(
      service.addComment(CLOSED, 'Regression check passed', actor),
    ).resolves.toMatchObject({ body: 'Regression check passed' });
  });
});
