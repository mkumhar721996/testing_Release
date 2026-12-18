import {
  BadRequestException,
  Controller,
  Get,
  Query,
  UseGuards,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PermissionGuard, ReadOnlyGuard } from '../access/permission.guard';
import { RequirePermission } from '../access/require-permission.decorator';
import { SessionGuard } from '../auth/session.guard';
import { Employee } from '../employees/employee.entity';
import { AuditEntry } from './audit-entry.entity';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@Controller('audit')
@UseGuards(SessionGuard, ReadOnlyGuard, PermissionGuard)
export class AuditController {
  constructor(
    @InjectRepository(AuditEntry)
    private readonly audit: Repository<AuditEntry>,
    @InjectRepository(Employee)
    private readonly employees: Repository<Employee>,
  ) {}

  /** Audit entries for one employee, each carrying their name even after they leave. */
  @Get()
  @RequirePermission('admin:view')
  async forEntity(@Query('entityId') entityId?: string) {
    if (typeof entityId !== 'string' || !UUID.test(entityId)) {
      throw new BadRequestException({ code: 'invalid_id' });
    }
    const person = await this.employees.findOneBy({ id: entityId });
    const rows = await this.audit.find({
      where: { entity: 'employee', entityId },
      order: { createdAt: 'ASC' },
    });
    return {
      entries: rows.map((a) => ({
        id: a.id,
        action: a.action,
        entityId: a.entityId,
        actorUserId: a.actorUserId,
        createdAt: a.createdAt,
        changes: a.changes,
        employeeName: person?.displayName ?? null,
      })),
    };
  }
}
