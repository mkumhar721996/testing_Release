import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AccessModule } from '../access/access.module';
import { AuditModule } from '../audit/audit.module';
import { Employee } from '../employees/employee.entity';
import { DefectComment } from './defect-comment.entity';
import { Defect } from './defect.entity';
import { DefectsController } from './defects.controller';
import { DefectsService } from './defects.service';
import { Team } from './team.entity';

@Module({
  imports: [
    AccessModule,
    AuditModule,
    TypeOrmModule.forFeature([Defect, DefectComment, Team, Employee]),
  ],
  controllers: [DefectsController],
  providers: [DefectsService],
})
export class DefectsModule {}
