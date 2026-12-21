import {
  Body,
  Controller,
  Post,
  Req,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { PermissionGuard, ReadOnlyGuard } from '../access/permission.guard';
import { Actor } from '../access/permissions';
import { RequirePermission } from '../access/require-permission.decorator';
import { SessionGuard } from '../auth/session.guard';
import {
  DefectInput,
  MAX_ATTACHMENT_BYTES,
  MAX_ATTACHMENTS,
} from './defect-input';
import { AttachmentUpload, DefectsService } from './defects.service';

@Controller('defects')
@UseGuards(SessionGuard, ReadOnlyGuard, PermissionGuard)
export class DefectsController {
  constructor(private readonly defects: DefectsService) {}

  // One file or one byte over the maximum gets past multer so the service can
  // answer with a code; exactly 5 files of exactly the limit are accepted.
  @Post()
  @RequirePermission('defects:report')
  @UseInterceptors(
    FilesInterceptor('attachments', MAX_ATTACHMENTS + 1, {
      limits: { fileSize: MAX_ATTACHMENT_BYTES + 1 },
    }),
  )
  report(
    @Req() req: { actor: Actor },
    @Body() body: Partial<DefectInput>,
    @UploadedFiles() files: AttachmentUpload[] = [],
  ) {
    return this.defects.report(body, files, req.actor.id);
  }
}
