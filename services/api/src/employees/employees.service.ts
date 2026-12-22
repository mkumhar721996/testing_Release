import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { AuditEntry } from '../audit/audit-entry.entity';
import { User } from '../auth/entities/user.entity';
import { Employee } from './employee.entity';
import {
  DirectReport,
  EmployeeFields,
  EmployeeInput,
  ManagerOption,
  parseContactInput,
  parseEmployeeInput,
} from './employee-input';
import { Actor } from '../access/permissions';

/** An employee as a caller may see it: hrNotes only for HR admins. */
export type EmployeeView = Omit<Employee, 'hrNotes'> & {
  hrNotes?: string | null;
  managerName?: string | null;
};

const SEARCH_LIMIT = 50;
const PG_UNIQUE_VIOLATION = '23505';

@Injectable()
export class EmployeesService {
  constructor(
    @InjectRepository(Employee)
    private readonly employees: Repository<Employee>,
    private readonly dataSource: DataSource,
    private readonly config: ConfigService,
  ) {}

  findById(id: string): Promise<Employee | null> {
    return this.employees.findOneBy({ id });
  }

  search(q: string): Promise<Employee[]> {
    return this.employees
      .createQueryBuilder('e')
      .where('e."displayName" ILIKE :q', { q: `%${q.trim()}%` })
      .orderBy('e."displayName"', 'ASC')
      .take(SEARCH_LIMIT)
      .getMany();
  }

  /** Employees whose manager is this one and who have not left; one level only. */
  directReports(managerEmployeeId: string): Promise<DirectReport[]> {
    return this.employees
      .createQueryBuilder('e')
      .innerJoin(Employee, 'm', 'm.id = e."managerId"')
      .select('e.id', 'id')
      .addSelect('e."displayName"', 'displayName')
      .addSelect('e."jobTitle"', 'jobTitle')
      .addSelect('e.department', 'department')
      .addSelect('m."displayName"', 'managerName')
      .addSelect('e."contactEmail"', 'contactEmail')
      .addSelect('e.phone', 'phone')
      .where('e."managerId" = :managerEmployeeId', { managerEmployeeId })
      .andWhere('e."leftAt" IS NULL')
      .orderBy('e."displayName"', 'ASC')
      .getRawMany<DirectReport>();
  }

  async options(): Promise<{
    departments: string[];
    managers: ManagerOption[];
  }> {
    const rows = await this.employees
      .createQueryBuilder('e')
      .leftJoin(User, 'u', 'u.id = e."userId"')
      .select('e.id', 'id')
      .addSelect('e."displayName"', 'displayName')
      .addSelect('u.role', 'role')
      .orderBy('e."displayName"', 'ASC')
      .getRawMany<{ id: string; displayName: string; role: string | null }>();
    return {
      departments: this.departments(),
      managers: rows.map((r) => ({
        id: r.id,
        displayName: r.displayName,
        isExecutive: r.role === 'read_only_executive',
      })),
    };
  }

  async create(
    input: Partial<EmployeeInput>,
    actorUserId: string,
  ): Promise<Employee> {
    const fields = parseEmployeeInput(
      input,
      this.departments(),
      'create',
    ) as EmployeeFields;
    try {
      return await this.dataSource.transaction(async (em) => {
        await this.assertManagerExists(em, fields.managerId);
        const saved = await em.save(Employee, {
          ...fields,
          userId: null,
          payCurrency: this.currency(),
        });
        await this.audit(em, actorUserId, 'create', saved.id, fields);
        return saved;
      });
    } catch (err) {
      throw await this.translate(err, fields.contactEmail);
    }
  }

  async update(
    id: string,
    patch: Partial<EmployeeInput>,
    actorUserId: string,
  ): Promise<Employee | null> {
    const fields = parseEmployeeInput(patch, this.departments(), 'update');
    try {
      return await this.dataSource.transaction(async (em) => {
        if (!(await em.existsBy(Employee, { id }))) return null;
        if (fields.managerId !== undefined) {
          await this.assertManagerExists(em, fields.managerId);
        }
        const changes: Partial<Employee> = { ...fields };
        if (fields.payAnnualMinor !== undefined) {
          changes.payCurrency = this.currency();
        }
        await em.update(Employee, { id }, changes);
        await this.audit(em, actorUserId, 'update', id, fields);
        return em.findOneBy(Employee, { id });
      });
    } catch (err) {
      throw await this.translate(err, fields.contactEmail);
    }
  }

  /** Self-service edit: only the contact fields, on the caller's own record. */
  async updateOwnContact(
    employeeId: string,
    body: unknown,
    actorUserId: string,
  ): Promise<Employee | null> {
    const fields = parseContactInput(body);
    try {
      return await this.dataSource.transaction(async (em) => {
        if (!(await em.existsBy(Employee, { id: employeeId }))) return null;
        await em.update(Employee, { id: employeeId }, { ...fields });
        await this.audit(em, actorUserId, 'update', employeeId, fields);
        return em.findOneBy(Employee, { id: employeeId });
      });
    } catch (err) {
      throw await this.translate(err, fields.contactEmail);
    }
  }

  /** The one place that decides HR-only visibility: notes go to HR admins only. */
  toView(employee: Employee, actor: Actor): EmployeeView {
    if (actor.role === 'hr_admin') return employee;
    const { hrNotes: _hidden, ...view } = employee;
    return view;
  }

  /** The caller's own record, with the manager's name resolved server-side. */
  async toOwnView(employee: Employee, actor: Actor): Promise<EmployeeView> {
    const manager = employee.managerId
      ? await this.employees.findOneBy({ id: employee.managerId })
      : null;
    return {
      ...this.toView(employee, actor),
      managerName: manager?.displayName ?? null,
    };
  }

  rename(
    id: string,
    displayName: string,
    actorUserId: string,
  ): Promise<Employee | null> {
    return this.update(id, { displayName }, actorUserId);
  }

  private departments(): string[] {
    return this.config
      .get<string>('EMPLOYEE_DEPARTMENTS', 'People,Finance,Platform')
      .split(',')
      .map((d) => d.trim())
      .filter(Boolean);
  }

  private currency(): string {
    return this.config.get<string>('PAY_CURRENCY', 'GBP');
  }

  private async assertManagerExists(
    em: EntityManager,
    managerId: string,
  ): Promise<void> {
    if (!(await em.existsBy(Employee, { id: managerId }))) {
      throw new BadRequestException({ code: 'manager_not_found' });
    }
  }

  private audit(
    em: EntityManager,
    actorUserId: string,
    action: AuditEntry['action'],
    entityId: string,
    changes: Partial<EmployeeFields>,
  ) {
    return em.save(AuditEntry, {
      actorUserId,
      entity: 'employee',
      entityId,
      action,
      changes: { ...changes },
    });
  }

  private async translate(
    err: unknown,
    contactEmail?: string,
  ): Promise<unknown> {
    if ((err as { code?: string })?.code !== PG_UNIQUE_VIOLATION) return err;
    const existing = contactEmail
      ? await this.employees.findOneBy({ contactEmail })
      : null;
    return new ConflictException({
      code: 'contact_email_taken',
      employeeId: existing?.id ?? null,
    });
  }
}
