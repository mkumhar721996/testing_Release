import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { Actor } from '../access/permissions';
import { AuditEntry } from '../audit/audit-entry.entity';
import { Clock } from '../auth/clock';
import { DefectComment } from './defect-comment.entity';
import { loadOwnedDefect } from './defect-record';
import { Defect } from './defect.entity';

@Injectable()
export class DefectsService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly clock: Clock,
  ) {}

  /** The defect with its comments, oldest first, for a team that owns its product. */
  async getRecord(
    defectId: string,
    actor: Actor,
  ): Promise<{
    defect: Defect;
    comments: DefectComment[];
    viewerName: string;
  }> {
    const em = this.dataSource.manager;
    const { defect, employee } = await loadOwnedDefect(em, defectId, actor);
    const comments = await em.find(DefectComment, {
      where: { defectId: defect.id },
      order: { createdAt: 'ASC' },
    });
    return { defect, comments, viewerName: employee.displayName };
  }

  /** Adds a comment to any status of defect; the comment and its audit entry are one transaction. */
  async addComment(
    defectId: string,
    body: string,
    actor: Actor,
  ): Promise<DefectComment> {
    return this.dataSource.transaction(async (em) => {
      const { defect, employee } = await loadOwnedDefect(em, defectId, actor);
      const comment = await em.save(DefectComment, {
        defectId: defect.id,
        authorUserId: actor.id,
        authorName: employee.displayName,
        body,
        createdAt: this.clock.now(),
      });
      await em.save(AuditEntry, {
        actorUserId: actor.id,
        entity: 'defect_comment',
        entityId: comment.id,
        action: 'create',
        changes: { defectId: defect.id, body },
      });
      return comment;
    });
  }
}
