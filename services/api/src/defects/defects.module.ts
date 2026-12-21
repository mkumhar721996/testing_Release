import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AccessModule } from '../access/access.module';
import { AuditModule } from '../audit/audit.module';
import { Clock, SystemClock } from '../auth/clock';
import { DefectComment } from './defect-comment.entity';
import { Defect } from './defect.entity';
import { DefectsController } from './defects.controller';
import { DefectsService } from './defects.service';
import { Team } from './team.entity';

@Module({
  imports: [
    AccessModule,
    AuditModule,
    TypeOrmModule.forFeature([Defect, DefectComment, Team]),
  ],
  controllers: [DefectsController],
  providers: [DefectsService, { provide: Clock, useClass: SystemClock }],
})
export class DefectsModule {}
