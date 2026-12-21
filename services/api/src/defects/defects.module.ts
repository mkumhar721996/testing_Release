import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AccessModule } from '../access/access.module';
import { AuditModule } from '../audit/audit.module';
import { DefectAttachmentStorage } from './defect-attachment-storage';
import { DefectAttachment } from './defect-attachment.entity';
import { Defect } from './defect.entity';
import { DefectsController } from './defects.controller';
import { DefectsService } from './defects.service';
import { S3DefectAttachmentStorage } from './s3-defect-attachment-storage';

@Module({
  imports: [
    AccessModule,
    AuditModule,
    TypeOrmModule.forFeature([Defect, DefectAttachment]),
  ],
  controllers: [DefectsController],
  providers: [
    DefectsService,
    { provide: DefectAttachmentStorage, useClass: S3DefectAttachmentStorage },
  ],
})
export class DefectsModule {}
