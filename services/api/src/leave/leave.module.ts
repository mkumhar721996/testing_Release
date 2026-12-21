import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AccessModule } from '../access/access.module';
import { Employee } from '../employees/employee.entity';
import { LeaveController } from './leave.controller';
import { LeaveEntry } from './leave-entry.entity';

@Module({
  imports: [AccessModule, TypeOrmModule.forFeature([LeaveEntry, Employee])],
  controllers: [LeaveController],
})
export class LeaveModule {}
