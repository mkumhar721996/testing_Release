import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { PermissionGuard, ReadOnlyGuard } from '../access/permission.guard';
import { Actor } from '../access/permissions';
import { RequirePermission } from '../access/require-permission.decorator';
import { SessionGuard } from '../auth/session.guard';
import { parseCommentBody } from './comment-input';
import { defectNotFound } from './defect-record';
import { DefectsService } from './defects.service';

// A malformed id is refused like an unknown one, so nothing is revealed.
const defectId = () =>
  new ParseUUIDPipe({ exceptionFactory: () => defectNotFound() });

@Controller('defects')
@UseGuards(SessionGuard, ReadOnlyGuard, PermissionGuard)
export class DefectsController {
  constructor(private readonly defects: DefectsService) {}

  @Get(':id')
  @RequirePermission('defects:read')
  getRecord(@Param('id', defectId()) id: string, @Req() req: { actor: Actor }) {
    return this.defects.getRecord(id, req.actor);
  }

  @Post(':id/comments')
  @RequirePermission('defects:comment')
  addComment(
    @Param('id', defectId()) id: string,
    @Body() body: { body?: unknown },
    @Req() req: { actor: Actor },
  ) {
    return this.defects.addComment(id, parseCommentBody(body?.body), req.actor);
  }
}
