import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AccessModule } from '../access/access.module';
import { AuditModule } from '../audit/audit.module';
import { Employee } from '../employees/employee.entity';
import { DocumentStorage } from './document-storage';
import { DocumentsController } from './documents.controller';
import { DocumentsService } from './documents.service';
import { RecordDocument } from './record-document.entity';
import { S3DocumentStorage } from './s3-document-storage';

@Module({
  imports: [
    AccessModule,
    AuditModule,
    TypeOrmModule.forFeature([RecordDocument, Employee]),
  ],
  controllers: [DocumentsController],
  providers: [
    DocumentsService,
    { provide: DocumentStorage, useClass: S3DocumentStorage },
  ],
})
export class DocumentsModule {}
