import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AccessModule } from '../access/access.module';
import { Employee } from '../employees/employee.entity';
import { AuditController } from './audit.controller';
import { AuditEntry } from './audit-entry.entity';

@Module({
  imports: [AccessModule, TypeOrmModule.forFeature([AuditEntry, Employee])],
  controllers: [AuditController],
  exports: [TypeOrmModule],
})
export class AuditModule {}
