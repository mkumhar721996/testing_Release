import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app/app.module';
import { AuditEntry } from '../src/audit/audit-entry.entity';
import { COGNITO_AUTH } from '../src/auth/cognito-auth.port';
import { User } from '../src/auth/entities/user.entity';
import { fakeCognito } from '../src/auth/testing/fakes';
import { DefectComment } from '../src/defects/defect-comment.entity';
import { Defect } from '../src/defects/defect.entity';
import { Team } from '../src/defects/team.entity';
import { Employee } from '../src/employees/employee.entity';

const PASSWORD = 'test-password';

process.env.SESSION_ENCRYPTION_KEY ??= 'test-encryption-key';

describe('Defect comments (e2e)', () => {
  let app: INestApplication;
  let agent: request.Agent;
  let ds: DataSource;
  const defect = (product: string, status = 'New') =>
    ds.getRepository(Defect).save({
      title: 'Crash on save',
      product,
      status,
      severity: 'High',
      component: 'Editor',
      environment: null,
      reporterName: 'Priya Nair',
      ownerName: null,
    });

  beforeAll(async () => {
    const cognito = fakeCognito();
    cognito.signIn.mockResolvedValue({ refreshToken: 'r', sub: 'sub' });
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(COGNITO_AUTH)
      .useValue(cognito)
      .compile();
    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    await app.init();
    ds = app.get(DataSource);
    const team = await ds
      .getRepository(Team)
      .save({ name: 'Core', products: ['Records'] });
    const user = await ds.getRepository(User).save({
      email: `defects${Date.now()}@example.com`,
      cognitoSub: 'sub',
      status: 'active',
      failedSignInCount: 0,
      lockStartedAt: null,
      role: 'employee',
    });
    await ds.getRepository(Employee).save({
      userId: user.id,
      displayName: 'Defect Tester',
      teamId: team.id,
    });
    agent = request.agent(app.getHttpServer());
    await agent
      .post('/auth/sign-in')
      .send({ email: user.email, password: PASSWORD });
  });

  afterAll(async () => {
    await app?.close();
  });

  it('posts, lists, isolates, refuses, hides and allows Closed (AC1-9)', async () => {
    const a = await defect('Records');
    const b = await defect('Records');
    const closed = await defect('Records', 'Closed');
    const payroll = await defect('Payroll');

    const posted = await agent
      .post(`/defects/${a.id}/comments`)
      .send({ body: 'Repro on build 412' })
      .expect(201);
    await agent
      .post(`/defects/${a.id}/comments`)
      .send({ body: 'Second' })
      .expect(201);
    const rec = await agent.get(`/defects/${a.id}`).expect(200);
    expect(rec.body.comments).toHaveLength(2);
    expect(rec.body.comments[0]).toMatchObject({
      author: 'Defect Tester',
      body: 'Repro on build 412',
    });
    expect(Number.isNaN(Date.parse(rec.body.comments[0].at))).toBe(false);

    const other = await agent.get(`/defects/${b.id}`).expect(200);
    expect(other.body.comments).toEqual([]);

    const empty = await agent
      .post(`/defects/${a.id}/comments`)
      .send({ body: '  ' })
      .expect(400);
    expect(empty.body.code).toBe('comment_empty');

    await agent.get(`/defects/${payroll.id}`).expect(404);
    await agent
      .post(`/defects/${payroll.id}/comments`)
      .send({ body: 'x' })
      .expect(404);
    expect(
      await ds.getRepository(DefectComment).countBy({ defectId: payroll.id }),
    ).toBe(0);

    await agent
      .post(`/defects/${closed.id}/comments`)
      .send({ body: 'ok' })
      .expect(201);

    expect(
      await ds
        .getRepository(AuditEntry)
        .countBy({ entity: 'defect_comment', entityId: posted.body.id }),
    ).toBe(1);
  });
});
