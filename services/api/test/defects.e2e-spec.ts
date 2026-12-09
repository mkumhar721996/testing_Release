import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app/app.module';
import { COGNITO_AUTH } from '../src/auth/cognito-auth.port';
import { User } from '../src/auth/entities/user.entity';
import { fakeCognito } from '../src/auth/testing/fakes';
import { Defect } from '../src/defects/defect.entity';
import { Team } from '../src/defects/team.entity';
import { Employee } from '../src/employees/employee.entity';

const PASSWORD = 'test-password';

process.env.SESSION_ENCRYPTION_KEY ??= 'test-encryption-key';

describe('Defects (e2e)', () => {
  let app: INestApplication;
  let agent: request.Agent;
  let defectA: Defect;
  let defectB: Defect;
  let closed: Defect;
  let otherProduct: Defect;

  const base = {
    title: 'Crash on save',
    severity: 'High',
    component: 'Editor',
    environment: null,
    reporterName: 'Priya Nair',
    ownerName: null,
  };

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
    const ds = app.get(DataSource);
    const team = await ds
      .getRepository(Team)
      .save({ name: 'Records team', products: ['Records'] });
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
    const defects = ds.getRepository(Defect);
    defectA = await defects.save({ ...base, product: 'Records', status: 'New' });
    defectB = await defects.save({ ...base, product: 'Records', status: 'New' });
    closed = await defects.save({ ...base, product: 'Records', status: 'Closed' });
    otherProduct = await defects.save({ ...base, product: 'Payroll', status: 'New' });
    agent = request.agent(app.getHttpServer());
    await agent.post('/auth/sign-in').send({ email: user.email, password: PASSWORD });
  });

  afterAll(async () => {
    await app?.close();
  });

  it('shows a posted comment with author and time (AC1-3)', async () => {
    await agent
      .post(`/defects/${defectA.id}/comments`)
      .send({ body: 'First note' })
      .expect(201);
    const res = await agent.get(`/defects/${defectA.id}`).expect(200);
    expect(res.body.comments).toHaveLength(1);
    expect(res.body.comments[0]).toMatchObject({
      author: 'Defect Tester',
      body: 'First note',
    });
    expect(Number.isNaN(Date.parse(res.body.comments[0].at))).toBe(false);
  });

  it('lists two comments and keeps them off other defects (AC4, AC5)', async () => {
    await agent
      .post(`/defects/${defectA.id}/comments`)
      .send({ body: 'Second note' })
      .expect(201);
    const a = await agent.get(`/defects/${defectA.id}`).expect(200);
    expect(a.body.comments.map((c: { body: string }) => c.body)).toEqual([
      'First note',
      'Second note',
    ]);
    const b = await agent.get(`/defects/${defectB.id}`).expect(200);
    expect(b.body.comments).toEqual([]);
  });

  it('hides a defect of a product the team does not own (AC6)', async () => {
    await agent.get(`/defects/${otherProduct.id}`).expect(404);
    await agent
      .post(`/defects/${otherProduct.id}/comments`)
      .send({ body: 'sneaky' })
      .expect(404);
  });

  it('refuses an empty comment with a code (AC7, AC8)', async () => {
    const res = await agent
      .post(`/defects/${defectB.id}/comments`)
      .send({ body: '   ' })
      .expect(400);
    expect(res.body.code).toBe('comment_empty');
    const b = await agent.get(`/defects/${defectB.id}`).expect(200);
    expect(b.body.comments).toEqual([]);
  });

  it('accepts a comment on a Closed defect (AC9)', async () => {
    await agent
      .post(`/defects/${closed.id}/comments`)
      .send({ body: 'Verified fixed' })
      .expect(201);
  });

  it('needs a session', async () => {
    await request(app.getHttpServer()).get(`/defects/${defectA.id}`).expect(401);
  });
});
