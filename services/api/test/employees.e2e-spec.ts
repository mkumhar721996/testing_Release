import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app/app.module';
import { AuditEntry } from '../src/audit/audit-entry.entity';
import { COGNITO_AUTH } from '../src/auth/cognito-auth.port';
import { User } from '../src/auth/entities/user.entity';
import { Role } from '../src/auth/role';
import { fakeCognito } from '../src/auth/testing/fakes';
import { Employee } from '../src/employees/employee.entity';

const PASSWORD = 'test-password';

process.env.SESSION_ENCRYPTION_KEY ??= 'test-encryption-key';

describe('Employee records (e2e)', () => {
  let app: INestApplication;
  let ds: DataSource;
  let n = 0;
  const unique = () => `${Date.now()}-${n++}`;

  const makePerson = async (
    role: Role,
    managerId: string | null = null,
    displayName = `Person ${unique()}`,
  ) => {
    const user = await ds.getRepository(User).save({
      email: `records${unique()}@example.com`,
      cognitoSub: 'sub',
      status: 'active',
      failedSignInCount: 0,
      lockStartedAt: null,
      role,
    });
    const employee = await ds
      .getRepository(Employee)
      .save({ userId: user.id, displayName, managerId });
    return { user, employee };
  };

  const signedIn = async (email: string) => {
    const agent = request.agent(app.getHttpServer());
    await agent.post('/auth/sign-in').send({ email, password: PASSWORD });
    return agent;
  };

  const validBody = (over: Record<string, unknown> = {}) => ({
    displayName: 'Priya Shah',
    jobTitle: 'Recruiter',
    department: 'People',
    managerId: undefined as string | undefined,
    payAnnual: 52000,
    contactEmail: `priya.shah.${unique()}@acme.example`,
    phone: '+44 20 7946 0188',
    ...over,
  });

  const createEmployee = async (
    agent: request.Agent,
    managerId: string,
    over: Record<string, unknown> = {},
  ) =>
    (
      await agent
        .post('/employees')
        .send(validBody({ managerId, ...over }))
        .expect(201)
    ).body as Employee;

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
  });

  afterAll(async () => {
    await app?.close();
  });

  it('finds an employee by name for an HR admin (AC1)', async () => {
    const admin = await makePerson('hr_admin');
    await makePerson('employee', null, 'Priya Raman');
    const agent = await signedIn(admin.user.email);
    const res = await agent.get('/employees').query({ q: 'priya' }).expect(200);
    expect(
      res.body.map((e: { displayName: string }) => e.displayName),
    ).toContain('Priya Raman');
  });

  it('lists a manager’s current direct reports only, work details only', async () => {
    const boss = await makePerson('manager', null, 'Daniel Okafor');
    await makePerson('employee', boss.employee.id, 'Tom Brennan');
    const amara = await makePerson('employee', boss.employee.id, 'Amara Osei');
    const leaver = await makePerson('employee', boss.employee.id, 'Left Lee');
    await ds
      .getRepository(Employee)
      .update({ id: leaver.employee.id }, { leftAt: new Date() });
    await makePerson('employee', amara.employee.id, 'Second Level');
    const agent = await signedIn(boss.user.email);
    const res = await agent.get('/employees/direct-reports').expect(200);
    expect(
      res.body.map((r: { displayName: string }) => r.displayName),
    ).toEqual(['Amara Osei', 'Tom Brennan']);
    expect(Object.keys(res.body[0]).sort()).toEqual([
      'contactEmail',
      'department',
      'displayName',
      'id',
      'jobTitle',
      'managerName',
      'phone',
    ]);
    expect(res.body[0].managerName).toBe('Daniel Okafor');
  });

  it('returns an empty list for a manager with no reports', async () => {
    const boss = await makePerson('manager');
    const agent = await signedIn(boss.user.email);
    const res = await agent.get('/employees/direct-reports').expect(200);
    expect(res.body).toEqual([]);
  });

  it('opens the full record for an HR admin (AC2)', async () => {
    const admin = await makePerson('hr_admin');
    const boss = await makePerson('manager');
    const agent = await signedIn(admin.user.email);
    const created = await createEmployee(agent, boss.employee.id);
    const res = await agent.get(`/employees/${created.id}`).expect(200);
    expect(res.body).toMatchObject({
      jobTitle: 'Recruiter',
      department: 'People',
      payAnnualMinor: 5200000,
      contactEmail: created.contactEmail,
    });
  });

  it('creates an employee with a manager (AC3)', async () => {
    const admin = await makePerson('hr_admin');
    const boss = await makePerson('manager');
    const agent = await signedIn(admin.user.email);
    const body = validBody({
      managerId: boss.employee.id,
      contactEmail: `New.Hire${unique()}@Acme.Example`,
    });
    const res = await agent.post('/employees').send(body).expect(201);
    const stored = await ds
      .getRepository(Employee)
      .findOneByOrFail({ id: res.body.id });
    expect(stored.managerId).toBe(boss.employee.id);
    expect(stored.contactEmail).toBe(body.contactEmail.toLowerCase());
    expect(
      await ds
        .getRepository(AuditEntry)
        .count({ where: { entityId: stored.id } }),
    ).toBe(1);
  });

  it('refuses a create with no manager (AC4)', async () => {
    const admin = await makePerson('hr_admin');
    const agent = await signedIn(admin.user.email);
    const body = validBody();
    const res = await agent.post('/employees').send(body).expect(400);
    expect(res.body.code).toBe('manager_required');
    expect(
      await ds
        .getRepository(Employee)
        .count({ where: { contactEmail: body.contactEmail } }),
    ).toBe(0);
  });

  it.each([
    ['displayName', 'Renamed Person'],
    ['jobTitle', 'Principal Analyst'],
    ['department', 'Finance'],
    ['payAnnual', 61000],
    ['contactEmail', `changed${unique()}@acme.example`],
    ['phone', '+44 20 0000 0000'],
  ])('changes %s and shows it on the record (AC5)', async (field, value) => {
    const admin = await makePerson('hr_admin');
    const boss = await makePerson('manager');
    const agent = await signedIn(admin.user.email);
    const created = await createEmployee(agent, boss.employee.id);
    await agent
      .patch(`/employees/${created.id}`)
      .send({ [field]: value })
      .expect(200);
    const res = await agent.get(`/employees/${created.id}`).expect(200);
    const shown =
      field === 'payAnnual' ? res.body.payAnnualMinor : res.body[field];
    expect(shown).toBe(field === 'payAnnual' ? 6100000 : value);
  });

  it('replaces the manager so the record has one (AC6)', async () => {
    const admin = await makePerson('hr_admin');
    const a = await makePerson('manager');
    const b = await makePerson('manager');
    const agent = await signedIn(admin.user.email);
    const created = await createEmployee(agent, a.employee.id);
    await agent
      .patch(`/employees/${created.id}`)
      .send({ managerId: b.employee.id })
      .expect(200);
    const stored = await ds
      .getRepository(Employee)
      .findOneByOrFail({ id: created.id });
    expect(stored.managerId).toBe(b.employee.id);
    const res = await agent.get(`/employees/${created.id}`).expect(200);
    expect(res.body.managerId).toBe(b.employee.id);
  });

  it('shows only the new job title (AC7)', async () => {
    const admin = await makePerson('hr_admin');
    const boss = await makePerson('manager');
    const agent = await signedIn(admin.user.email);
    const created = await createEmployee(agent, boss.employee.id, {
      jobTitle: 'X',
    });
    const res = await agent
      .patch(`/employees/${created.id}`)
      .send({ jobTitle: 'Y' })
      .expect(200);
    expect(res.body.jobTitle).toBe('Y');
    expect(JSON.stringify(res.body)).not.toContain('"X"');
  });

  it('refuses a duplicate contact email in any casing (AC8)', async () => {
    const admin = await makePerson('hr_admin');
    const boss = await makePerson('manager');
    const agent = await signedIn(admin.user.email);
    const email = `dup${unique()}@acme.example`;
    await createEmployee(agent, boss.employee.id, { contactEmail: email });
    const before = await ds.getRepository(Employee).count();
    const res = await agent
      .post('/employees')
      .send(
        validBody({
          managerId: boss.employee.id,
          contactEmail: email.toUpperCase(),
        }),
      )
      .expect(409);
    expect(res.body.code).toBe('contact_email_taken');
    expect(await ds.getRepository(Employee).count()).toBe(before);
  });

  it('allows a matching name with a different email (AC9)', async () => {
    const admin = await makePerson('hr_admin');
    const boss = await makePerson('manager');
    const agent = await signedIn(admin.user.email);
    const displayName = `Same Name ${unique()}`;
    await createEmployee(agent, boss.employee.id, { displayName });
    await createEmployee(agent, boss.employee.id, { displayName });
    expect(
      await ds.getRepository(Employee).count({ where: { displayName } }),
    ).toBe(2);
  });

  it('refuses non-HR edits of job, manager and pay (AC10)', async () => {
    const hr = await makePerson('hr_admin');
    const boss = await makePerson('manager');
    const report = await makePerson('employee', boss.employee.id);
    const exec = await makePerson('read_only_executive');
    const patch = {
      jobTitle: 'Hacked',
      managerId: hr.employee.id,
      payAnnual: 1,
    };
    for (const who of [report, boss, exec]) {
      const agent = await signedIn(who.user.email);
      await agent
        .patch(`/employees/${report.employee.id}`)
        .send(patch)
        .expect(403);
    }
    const stored = await ds
      .getRepository(Employee)
      .findOneByOrFail({ id: report.employee.id });
    expect(stored.managerId).toBe(boss.employee.id);
    expect(stored.jobTitle).toBeNull();
  });

  it('sets a designated executive as the only manager (AC11)', async () => {
    const admin = await makePerson('hr_admin');
    const exec = await makePerson('read_only_executive', null, 'Ada Lindqvist');
    const top = await makePerson('manager');
    const agent = await signedIn(admin.user.email);
    await agent
      .patch(`/employees/${top.employee.id}`)
      .send({ managerId: exec.employee.id })
      .expect(200);
    const stored = await ds
      .getRepository(Employee)
      .findOneByOrFail({ id: top.employee.id });
    expect(stored.managerId).toBe(exec.employee.id);
    const options = await agent.get('/employees/options').expect(200);
    expect(options.body.managers).toContainEqual({
      id: exec.employee.id,
      displayName: 'Ada Lindqvist',
      isExecutive: true,
    });
  });

  it('still returns an old row that has none of the new fields', async () => {
    const admin = await makePerson('hr_admin');
    const old = await makePerson('employee');
    const agent = await signedIn(admin.user.email);
    const res = await agent.get(`/employees/${old.employee.id}`).expect(200);
    expect(res.body.jobTitle).toBeNull();
    const own = await (
      await signedIn(old.user.email)
    )
      .get('/employees/me')
      .expect(200);
    expect(own.body.contactEmail).toBeNull();
    expect(own.body.address).toBeNull();
  });

  describe('employee self-service', () => {
    const setupOwn = async () => {
      const boss = await makePerson('manager', null, 'Tom Okafor');
      const me = await makePerson('employee', boss.employee.id);
      const other = await makePerson('employee', boss.employee.id);
      const email = `me.${unique()}@acme.example`;
      await ds.getRepository(Employee).update(me.employee.id, {
        jobTitle: 'Analyst',
        payAnnualMinor: 5200000,
        payCurrency: 'GBP',
        contactEmail: email,
        phone: '+44 20 7946 0188',
        address: '14 Alder Court',
        hrNotes: 'Performance plan',
      });
      return { boss, me, other, email, agent: await signedIn(me.user.email) };
    };

    it('shows the own record with pay, manager name, no hrNotes (AC1, AC7, AC8)', async () => {
      const { agent, me, boss } = await setupOwn();
      const res = await agent.get('/employees/me').expect(200);
      expect(res.body).toMatchObject({
        id: me.employee.id,
        managerName: 'Tom Okafor',
        managerId: boss.employee.id,
        payAnnualMinor: 5200000,
        payCurrency: 'GBP',
        address: '14 Alder Court',
      });
      expect(res.body).not.toHaveProperty('hrNotes');
      expect(JSON.stringify(res.body)).not.toContain('Performance plan');
    });

    it('saves a new phone and shows it (AC3)', async () => {
      const { agent } = await setupOwn();
      const res = await agent
        .patch('/employees/me/contact')
        .send({ phone: '+44 7700 900188' })
        .expect(200);
      expect(res.body.phone).toBe('+44 7700 900188');
      expect(JSON.stringify(res.body)).not.toContain('Performance plan');
      const again = await agent.get('/employees/me').expect(200);
      expect(again.body.phone).toBe('+44 7700 900188');
    });

    it('refuses job, manager and pay edits (AC5)', async () => {
      const { agent, boss } = await setupOwn();
      for (const body of [
        { jobTitle: 'CEO' },
        { payAnnual: 1 },
        { managerId: boss.employee.id },
      ]) {
        const res = await agent
          .patch('/employees/me/contact')
          .send(body)
          .expect(400);
        expect(res.body.code).toBe('field_not_editable');
      }
      const again = await agent.get('/employees/me').expect(200);
      expect(again.body.jobTitle).toBe('Analyst');
      expect(again.body.payAnnualMinor).toBe(5200000);
    });

    it('refuses another employee’s record and edit (AC6)', async () => {
      const { agent, other } = await setupOwn();
      const res = await agent.get(`/employees/${other.employee.id}`).expect(403);
      expect(res.body).not.toHaveProperty('displayName');
      await agent
        .patch(`/employees/${other.employee.id}`)
        .send({ phone: '1' })
        .expect(403);
    });

    it('refuses a malformed email and keeps the old one (AC9, AC11)', async () => {
      const { agent, email } = await setupOwn();
      const res = await agent
        .patch('/employees/me/contact')
        .send({ contactEmail: 'priya@example' })
        .expect(400);
      expect(res.body.code).toBe('contact_email_invalid');
      const again = await agent.get('/employees/me').expect(200);
      expect(again.body.contactEmail).toBe(email);
    });

    it('refuses a cleared contact field (AC12)', async () => {
      const { agent } = await setupOwn();
      const phone = await agent
        .patch('/employees/me/contact')
        .send({ phone: '' })
        .expect(400);
      expect(phone.body.code).toBe('phone_invalid');
      const address = await agent
        .patch('/employees/me/contact')
        .send({ address: '  ' })
        .expect(400);
      expect(address.body.code).toBe('address_invalid');
      const again = await agent.get('/employees/me').expect(200);
      expect(again.body.phone).toBe('+44 20 7946 0188');
      expect(again.body.address).toBe('14 Alder Court');
    });

    it('shows hrNotes to HR and hides them from a manager (AC8)', async () => {
      const { me, boss } = await setupOwn();
      const hr = await makePerson('hr_admin');
      const hrAgent = await signedIn(hr.user.email);
      const hrView = await hrAgent.get(`/employees/${me.employee.id}`).expect(200);
      expect(hrView.body.hrNotes).toBe('Performance plan');
      const mgr = await (
        await signedIn(boss.user.email)
      )
        .get(`/employees/${me.employee.id}`)
        .expect(200);
      expect(JSON.stringify(mgr.body)).not.toContain('Performance plan');
    });
  });
});
