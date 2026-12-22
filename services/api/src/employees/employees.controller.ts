import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { PermissionGuard, ReadOnlyGuard } from '../access/permission.guard';
import { Actor } from '../access/permissions';
import { RequirePermission } from '../access/require-permission.decorator';
import { SessionGuard } from '../auth/session.guard';
import { EmployeeInput } from './employee-input';
import { EmployeesService } from './employees.service';

@Controller('employees')
@UseGuards(SessionGuard, ReadOnlyGuard, PermissionGuard)
export class EmployeesController {
  constructor(private readonly employees: EmployeesService) {}

  @Get('me')
  async me(@Req() req: { actor: Actor }) {
    if (!req.actor.employeeId) {
      throw new ForbiddenException({ code: 'forbidden' });
    }
    const employee = await this.employees.findById(req.actor.employeeId);
    return employee && this.employees.toOwnView(employee, req.actor);
  }

  /** Declared before `:id` so "me" is never taken as a record id. */
  @Patch('me/contact')
  async updateMyContact(@Req() req: { actor: Actor }, @Body() body: unknown) {
    if (!req.actor.employeeId) {
      throw new ForbiddenException({ code: 'forbidden' });
    }
    const updated = await this.employees.updateOwnContact(
      req.actor.employeeId,
      body,
      req.actor.id,
    );
    if (!updated) throw new NotFoundException({ code: 'not_found' });
    return this.employees.toOwnView(updated, req.actor);
  }

  @Get()
  @RequirePermission('employees:search')
  async list(@Req() req: { actor: Actor }, @Query('q') q?: string) {
    const found = await this.employees.search(typeof q === 'string' ? q : '');
    return found.map((e) => this.employees.toView(e, req.actor));
  }

  @Get('options')
  @RequirePermission('employees:search')
  options() {
    return this.employees.options();
  }

  @Get('direct-reports')
  @RequirePermission('reports:read')
  directReports(@Req() req: { actor: Actor }) {
    return this.employees.directReports(req.actor.employeeId as string);
  }

  @Post()
  @RequirePermission('employees:create')
  async create(
    @Req() req: { actor: Actor },
    @Body() body: Partial<EmployeeInput>,
  ) {
    const created = await this.employees.create(body, req.actor.id);
    return this.employees.toView(created, req.actor);
  }

  @Get(':id')
  @RequirePermission('record:read')
  async get(@Req() req: { actor: Actor }, @Param('id') id: string) {
    const employee = await this.employees.findById(id);
    return employee && this.employees.toView(employee, req.actor);
  }

  @Patch(':id')
  @RequirePermission('record:write')
  async update(
    @Req() req: { actor: Actor },
    @Param('id') id: string,
    @Body() body: Partial<EmployeeInput>,
  ) {
    const updated = await this.employees.update(id, body, req.actor.id);
    if (!updated) throw new NotFoundException({ code: 'not_found' });
    return this.employees.toView(updated, req.actor);
  }
}
