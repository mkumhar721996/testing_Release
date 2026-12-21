import {
  BadRequestException,
  Controller,
  Get,
  Param,
  Req,
  UseGuards,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PermissionGuard, ReadOnlyGuard } from '../access/permission.guard';
import { Actor } from '../access/permissions';
import { RequirePermission } from '../access/require-permission.decorator';
import { SessionGuard } from '../auth/session.guard';
import { Employee } from '../employees/employee.entity';
import { LeaveEntry } from './leave-entry.entity';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@Controller('leave')
@UseGuards(SessionGuard, ReadOnlyGuard, PermissionGuard)
export class LeaveController {
  constructor(
    @InjectRepository(LeaveEntry)
    private readonly leave: Repository<LeaveEntry>,
    @InjectRepository(Employee)
    private readonly employees: Repository<Employee>,
  ) {}

  @Get('me')
  @RequirePermission('leave:read')
  async me(@Req() req: { actor: Actor }) {
    const { employeeId } = req.actor;
    const entries = employeeId ? await this.leave.findBy({ employeeId }) : [];
    return { entries };
  }

  /** Any employee's leave history, with their name even once they have left. */
  @Get('employees/:employeeId')
  @RequirePermission('leave:read-any')
  async forEmployee(@Param('employeeId') employeeId: string) {
    if (!UUID.test(employeeId)) {
      throw new BadRequestException({ code: 'invalid_id' });
    }
    const person = await this.employees.findOneBy({ id: employeeId });
    const entries = await this.leave.findBy({ employeeId });
    return { employeeName: person?.displayName ?? null, entries };
  }
}
