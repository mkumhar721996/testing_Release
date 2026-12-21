import { Body, Controller, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import { PermissionGuard, ReadOnlyGuard } from '../access/permission.guard';
import { Actor } from '../access/permissions';
import { RequirePermission } from '../access/require-permission.decorator';
import { SessionGuard } from '../auth/session.guard';
import { parseCommentBody } from './comment-input';
import { defectNotFound } from './defect-record';
import { DefectsService } from './defects.service';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** A malformed id is "not found", like an unknown or unowned one. */
const defectId = (id: string): string => {
  if (!UUID.test(id)) throw defectNotFound();
  return id;
};

@Controller('defects')
@UseGuards(SessionGuard, ReadOnlyGuard, PermissionGuard)
export class DefectsController {
  constructor(private readonly defects: DefectsService) {}

  @Get(':id')
  @RequirePermission('defects:read')
  record(@Req() req: { actor: Actor }, @Param('id') id: string) {
    return this.defects.getRecord(defectId(id), req.actor);
  }

  @Post(':id/comments')
  @RequirePermission('defects:comment')
  comment(
    @Req() req: { actor: Actor },
    @Param('id') id: string,
    @Body() body: { body?: unknown },
  ) {
    const text = parseCommentBody(body?.body);
    return this.defects.addComment(defectId(id), text, req.actor);
  }
}
