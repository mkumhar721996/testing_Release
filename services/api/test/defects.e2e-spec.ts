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

describe('Defect comments (e2e)', () => {
  let app: INestApplication;
  let ds: DataSource;
  let agent: request.Agent;
  let otherAgent: request.Agent;
  let defectA: Defect;
  let defectB: Defect;
  let closed: Defect;
  let otherProduct: Defect;

  const signIn = async (
    server: ReturnType<INestApplication['getHttpServer']>,
    name: string,
    teamId: string,
  ) => {
    const user = await ds.getRepository(User).save({
      email: `${name}${Date.now()}@example.com`,
      cognitoSub: 'sub',
      status: 'active',
      failedSignInCount: 0,
      lockStartedAt: null,
      role: 'employee',
    });
    await ds
      .getRepository(Employee)
      .save({ userId: user.id, displayName: name, teamId });
    const a = request.agent(server);
    await a.post('/auth/sign-in').send({ email: user.email, password: PASSWORD });
    return a;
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
    ds = app.get(DataSource);
    const stamp = Date.now();
    const productX = `ProductX${stamp}`;
    const productY = `ProductY${stamp}`;
    const teams = ds.getRepository(Team);
    const teamX = await teams.save({ name: 'Team X', products: [productX] });
    const teamY = await teams.save({ name: 'Team Y', products: [productY] });
    const defects = ds.getRepository(Defect);
    const make = (n: number, product: string, status = 'New') =>
      defects.save({
        number: `DEF-E2E-${stamp}-${n}`,
        title: `Defect ${n}`,
        product,
        status,
      });
    defectA = await make(1, productX);
    defectB = await make(2, productX);
    closed = await make(3, productX, 'Closed');
    otherProduct = defectA;
    agent = await signIn(app.getHttpServer(), 'Dana Okafor', teamX.id);
    otherAgent = await signIn(app.getHttpServer(), 'Yuri Team', teamY.id);
  });

  afterAll(async () => {
    await app?.close();
  });

  it('posts a comment that is listed with author and time (AC1-3)', async () => {
    await agent
      .post(`/defects/${defectA.id}/comments`)
      .send({ body: 'Hi' })
      .expect(201);
    const res = await agent.get(`/defects/${defectA.id}`).expect(200);
    expect(res.body.comments).toHaveLength(1);
    expect(res.body.comments[0]).toMatchObject({
      body: 'Hi',
      authorName: 'Dana Okafor',
    });
    expect(new Date(res.body.comments[0].createdAt).toISOString()).toBe(
      res.body.comments[0].createdAt,
    );
  });

  it('lists two comments and keeps them off another defect (AC4, AC5)', async () => {
    await agent
      .post(`/defects/${defectA.id}/comments`)
      .send({ body: 'Second' })
      .expect(201);
    const a = await agent.get(`/defects/${defectA.id}`).expect(200);
    expect(a.body.comments.map((c: { body: string }) => c.body)).toEqual([
      'Hi',
      'Second',
    ]);
    const b = await agent.get(`/defects/${defectB.id}`).expect(200);
    expect(b.body.comments).toEqual([]);
  });

  it('refuses an empty comment and lists the same comments (AC7)', async () => {
    const res = await agent
      .post(`/defects/${defectA.id}/comments`)
      .send({ body: '  ' })
      .expect(400);
    expect(res.body.code).toBe('comment_empty');
    const a = await agent.get(`/defects/${defectA.id}`).expect(200);
    expect(a.body.comments).toHaveLength(2);
  });

  it("hides another team's product defect and its comments (AC6)", async () => {
    const get = await otherAgent.get(`/defects/${otherProduct.id}`).expect(404);
    expect(get.body.code).toBe('defect_not_found');
    const post = await otherAgent
      .post(`/defects/${otherProduct.id}/comments`)
      .send({ body: 'Intruder' })
      .expect(404);
    expect(post.body.code).toBe('defect_not_found');
    expect(JSON.stringify([get.body, post.body])).not.toContain('Second');
    const own = await agent.get(`/defects/${defectA.id}`).expect(200);
    expect(JSON.stringify(own.body)).not.toContain('Intruder');
  });

  it('accepts a comment on a Closed defect (AC9)', async () => {
    await agent
      .post(`/defects/${closed.id}/comments`)
      .send({ body: 'Still happens' })
      .expect(201);
  });

  it('refuses a request without a session', async () => {
    await request(app.getHttpServer()).get(`/defects/${defectA.id}`).expect(401);
  });
});
