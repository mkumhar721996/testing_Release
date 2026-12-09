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
import { DefectsService } from './defects.service';

@Controller('defects')
@UseGuards(SessionGuard, ReadOnlyGuard, PermissionGuard)
export class DefectsController {
  constructor(private readonly defects: DefectsService) {}

  @Get(':id')
  @RequirePermission('defects:read')
  record(
    @Req() req: { actor: Actor },
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.defects.getRecord(id, req.actor);
  }

  @Post(':id/comments')
  @RequirePermission('defects:comment')
  comment(
    @Req() req: { actor: Actor },
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: { body?: unknown },
  ) {
    return this.defects.addComment(id, body?.body, req.actor);
  }
}
