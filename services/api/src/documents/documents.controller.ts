import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Req,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { PermissionGuard, ReadOnlyGuard } from '../access/permission.guard';
import { Actor } from '../access/permissions';
import { RequirePermission } from '../access/require-permission.decorator';
import { SessionGuard } from '../auth/session.guard';
import { MAX_DOCUMENT_BYTES } from './document-input';
import { DocumentsService, DocumentUpload } from './documents.service';

@Controller('employees/:id/documents')
@UseGuards(SessionGuard, ReadOnlyGuard, PermissionGuard)
export class DocumentsController {
  constructor(private readonly documents: DocumentsService) {}

  // No RequirePermission: the service decides, so a non-HR caller gets an
  // empty list rather than a 403 that would reveal the record exists.
  @Get()
  list(@Req() req: { actor: Actor }, @Param('id') id: string) {
    return this.documents.list(req.actor, id);
  }

  // One byte over the limit gets past multer so the service can reject it with
  // a code; a file of exactly the limit must be accepted.
  @Post()
  @RequirePermission('documents:upload')
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: MAX_DOCUMENT_BYTES + 1 } }),
  )
  upload(
    @Req() req: { actor: Actor },
    @Param('id') id: string,
    @Body() body: { category?: unknown },
    @UploadedFile() file?: DocumentUpload,
  ) {
    return this.documents.upload(req.actor, id, body, file);
  }

  @Get(':documentId/download')
  @RequirePermission('documents:read')
  async download(
    @Param('id') id: string,
    @Param('documentId') documentId: string,
    @Res() res: Response,
  ) {
    const { doc, body } = await this.documents.download(id, documentId);
    res.setHeader('Content-Type', doc.contentType);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="download"; filename*=UTF-8''${encodeURIComponent(doc.fileName)}`,
    );
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(body);
  }
}
