import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app/app.module';
import { COGNITO_AUTH } from '../src/auth/cognito-auth.port';
import { User } from '../src/auth/entities/user.entity';
import { Role } from '../src/auth/role';
import { fakeCognito } from '../src/auth/testing/fakes';
import { DefectAttachmentStorage } from '../src/defects/defect-attachment-storage';
import { Defect } from '../src/defects/defect.entity';
import { InMemoryDefectAttachmentStorage } from '../src/defects/testing/fakes';
import { CreateDefects1766000000000 } from '../src/migrations/1766000000000-CreateDefects';

const PASSWORD = 'test-password';

process.env.SESSION_ENCRYPTION_KEY ??= 'test-encryption-key';

describe('Defects (e2e)', () => {
  let app: INestApplication;
  let ds: DataSource;
  let storage: InMemoryDefectAttachmentStorage;
  const agents = new Map<Role, request.Agent>();
  const roles: Role[] = ['employee', 'manager', 'hr_admin', 'read_only_executive'];
  const valid = (r: request.Test) =>
    r
      .field('title', 'Checkout total wrong')
      .field('description', 'Discount ignored')
      .field('severity', 'High');

  beforeAll(async () => {
    const cognito = fakeCognito();
    cognito.signIn.mockResolvedValue({ refreshToken: 'r', sub: 'sub' });
    storage = new InMemoryDefectAttachmentStorage();
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(COGNITO_AUTH)
      .useValue(cognito)
      .overrideProvider(DefectAttachmentStorage)
      .useValue(storage)
      .compile();
    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    await app.init();
    ds = app.get(DataSource);
    for (const role of roles) {
      const user = await ds.getRepository(User).save({
        email: `defects-${role}${Date.now()}@example.com`,
        cognitoSub: 'sub',
        status: 'active',
        failedSignInCount: 0,
        lockStartedAt: null,
        role,
      });
      const agent = request.agent(app.getHttpServer());
      await agent
        .post('/auth/sign-in')
        .send({ email: user.email, password: PASSWORD });
      agents.set(role, agent);
    }
  });

  afterAll(async () => {
    await app?.close();
  });

  const count = () => ds.getRepository(Defect).count();
  const file = (size: number, name = 'a.png') => ({
    buffer: Buffer.alloc(size),
    opts: { filename: name, contentType: 'image/png' },
  });

  it.each(['employee', 'manager', 'hr_admin'] as Role[])(
    'accepts a report from %s (AC1)',
    async (role) => {
      await valid(agents.get(role)!.post('/defects')).expect(201);
    },
  );

  it('refuses the read-only executive and records nothing (AC2)', async () => {
    const before = await count();
    const res = await valid(
      agents.get('read_only_executive')!.post('/defects'),
    ).expect(403);
    expect(res.body).toMatchObject({ code: 'forbidden' });
    expect(await count()).toBe(before);
  });

  it('refuses a 6th file and saves nothing (AC8)', async () => {
    const before = await count();
    let req = valid(agents.get('employee')!.post('/defects'));
    for (let i = 0; i < 6; i++) {
      const f = file(4, `f${i}.png`);
      req = req.attach('attachments', f.buffer, f.opts);
    }
    const res = await req.expect(400);
    expect(res.body).toMatchObject({ code: 'too_many_attachments' });
    expect(await count()).toBe(before);
  });

  it('accepts exactly 5 files of exactly 1,048,576 bytes (AC7, AC11)', async () => {
    let req = valid(agents.get('employee')!.post('/defects'));
    for (let i = 0; i < 5; i++) {
      const f = file(1_048_576, `f${i}.png`);
      req = req.attach('attachments', f.buffer, f.opts);
    }
    await req.expect(201);
  });

  it('refuses a file one byte over (AC10)', async () => {
    const f = file(1_048_577);
    const res = await valid(agents.get('employee')!.post('/defects'))
      .attach('attachments', f.buffer, f.opts)
      .expect(400);
    expect(res.body).toMatchObject({ code: 'attachment_too_large' });
  });

  it('saves nothing and stores nothing when a required field is empty (AC19)', async () => {
    const before = await count();
    const objects = storage.objects.size;
    const f = file(4);
    await agents
      .get('employee')!
      .post('/defects')
      .field('title', '')
      .field('description', 'd')
      .field('severity', 'High')
      .attach('attachments', f.buffer, f.opts)
      .expect(400);
    expect(await count()).toBe(before);
    expect(storage.objects.size).toBe(objects);
  });

  it('runs the migration twice without error', async () => {
    const runner = ds.createQueryRunner();
    try {
      await new CreateDefects1766000000000().up(runner);
      await new CreateDefects1766000000000().up(runner);
    } finally {
      await runner.release();
    }
  });
});
