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
const MISSING = '00000000-0000-4000-8000-000000000000';

process.env.SESSION_ENCRYPTION_KEY ??= 'test-encryption-key';

describe('Defect comments (e2e)', () => {
  let app: INestApplication;
  let ds: DataSource;
  let member: request.Agent;
  let outsider: request.Agent;
  let defectA: Defect;
  let defectB: Defect;
  let defectX: Defect;
  let defectClosed: Defect;
  const stamp = Date.now();

  const signIn = async (name: string, team: Team) => {
    const user = await ds.getRepository(User).save({
      email: `${name.replace(/\s/g, '')}${stamp}@example.com`,
      cognitoSub: 'sub',
      status: 'active',
      failedSignInCount: 0,
      lockStartedAt: null,
      role: 'employee',
    });
    await ds
      .getRepository(Employee)
      .save({ userId: user.id, displayName: name, teamId: team.id });
    const agent = request.agent(app.getHttpServer());
    await agent
      .post('/auth/sign-in')
      .send({ email: user.email, password: PASSWORD });
    return agent;
  };

  const newDefect = (n: string, product: string, status = 'In Progress') =>
    ds.getRepository(Defect).save({
      number: `DEF-${stamp}-${n}`,
      title: `Defect ${n}`,
      product,
      status,
      severity: 'High',
      component: null,
      environment: null,
      reporterName: 'Reporter',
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

    const teams = ds.getRepository(Team);
    const owners = await teams.save({
      name: `Owners ${stamp}`,
      products: [`Product-X-${stamp}`],
    });
    const others = await teams.save({
      name: `Others ${stamp}`,
      products: [`Product-Y-${stamp}`],
    });
    member = await signIn('Dana Okafor', owners);
    outsider = await signIn('Omar Outsider', others);
    defectA = await newDefect('A', `Product-X-${stamp}`);
    defectB = await newDefect('B', `Product-X-${stamp}`);
    defectX = await newDefect('X', `Product-X-${stamp}`);
    defectClosed = await newDefect('C', `Product-X-${stamp}`, 'Closed');
  });

  afterAll(async () => {
    await app?.close();
  });

  it('posts a comment and lists it with author and time (AC1-3)', async () => {
    const posted = await member
      .post(`/defects/${defectA.id}/comments`)
      .send({ body: 'Hi' })
      .expect(201);
    expect(posted.body.body).toBe('Hi');
    const res = await member.get(`/defects/${defectA.id}`).expect(200);
    expect(res.body.comments).toEqual([
      expect.objectContaining({
        body: 'Hi',
        authorName: 'Dana Okafor',
        createdAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T.*Z$/),
      }),
    ]);
  });

  it('lists two comments, and keeps them off another defect (AC4, AC5)', async () => {
    await member
      .post(`/defects/${defectA.id}/comments`)
      .send({ body: 'Second' })
      .expect(201);
    const a = await member.get(`/defects/${defectA.id}`).expect(200);
    expect(a.body.comments.map((c: { body: string }) => c.body)).toEqual([
      'Hi',
      'Second',
    ]);
    const b = await member.get(`/defects/${defectB.id}`).expect(200);
    expect(b.body.comments).toEqual([]);
  });

  it('refuses an empty comment and adds nothing (AC7)', async () => {
    const before = await member.get(`/defects/${defectB.id}`);
    const res = await member
      .post(`/defects/${defectB.id}/comments`)
      .send({ body: '  ' })
      .expect(400);
    expect(res.body.code).toBe('comment_empty');
    const after = await member.get(`/defects/${defectB.id}`);
    expect(after.body.comments).toEqual(before.body.comments);
  });

  it('shows another team neither the record nor its comments (AC6)', async () => {
    await member
      .post(`/defects/${defectX.id}/comments`)
      .send({ body: 'Internal note' })
      .expect(201);
    const get = await outsider.get(`/defects/${defectX.id}`).expect(404);
    const post = await outsider
      .post(`/defects/${defectX.id}/comments`)
      .send({ body: 'Sneaky' })
      .expect(404);
    for (const res of [get, post]) {
      expect(res.body.code).toBe('defect_not_found');
      expect(JSON.stringify(res.body)).not.toContain('Internal note');
    }
    await outsider.get(`/defects/${MISSING}`).expect(404);
    await outsider.get('/defects/not-an-id').expect(404);
  });

  it('accepts a comment on a Closed defect (AC9)', async () => {
    await member
      .post(`/defects/${defectClosed.id}/comments`)
      .send({ body: 'Still useful' })
      .expect(201);
  });

  it('requires a session', async () => {
    await request(app.getHttpServer())
      .get(`/defects/${defectA.id}`)
      .expect(401);
  });
});
