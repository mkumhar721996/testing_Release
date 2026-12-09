import { Injectable, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { Actor } from '../access/permissions';
import { AuditEntry } from '../audit/audit-entry.entity';
import { Employee } from '../employees/employee.entity';
import { parseCommentBody } from './comment-input';
import { DefectComment } from './defect-comment.entity';
import { CommentView, DefectRecord } from './defect-record';
import { Defect } from './defect.entity';
import { Team } from './team.entity';

const toView = (c: DefectComment): CommentView => ({
  id: c.id,
  author: c.authorName,
  at: c.createdAt.toISOString(),
  body: c.body,
});

@Injectable()
export class DefectsService {
  constructor(private readonly dataSource: DataSource) {}

  async getRecord(defectId: string, actor: Actor): Promise<DefectRecord> {
    const { defect, employee } = await this.loadVisibleDefect(defectId, actor);
    const comments = await this.dataSource
      .getRepository(DefectComment)
      .find({ where: { defectId }, order: { createdAt: 'ASC', id: 'ASC' } });
    return {
      id: defect.id,
      key: `DEF-${defect.number}`,
      title: defect.title,
      status: defect.status,
      product: defect.product,
      severity: defect.severity,
      component: defect.component,
      reporter: defect.reporterName,
      owner: defect.ownerName,
      created: defect.createdAt.toISOString(),
      environment: defect.environment,
      viewer: employee.displayName,
      comments: comments.map(toView),
    };
  }

  async addComment(
    defectId: string,
    body: unknown,
    actor: Actor,
  ): Promise<CommentView> {
    const { employee } = await this.loadVisibleDefect(defectId, actor);
    const text = parseCommentBody(body);
    // No check on the defect's status: a Closed defect still takes comments.
    return this.dataSource.transaction(async (em) => {
      const saved = await em.save(DefectComment, {
        defectId,
        authorUserId: actor.id,
        authorName: employee.displayName,
        body: text,
      });
      await em.save(AuditEntry, {
        actorUserId: actor.id,
        entity: 'defect_comment',
        entityId: saved.id,
        action: 'create',
        changes: { defectId, body: text },
      });
      return toView(saved);
    });
  }

  /** The defect, only when the actor's team owns its product; otherwise not found. */
  private async loadVisibleDefect(defectId: string, actor: Actor) {
    const notFound = () => new NotFoundException({ code: 'defect_not_found' });
    if (actor.employeeId === null) throw notFound();
    const employee = await this.dataSource
      .getRepository(Employee)
      .findOneBy({ id: actor.employeeId });
    if (!employee?.teamId) throw notFound();
    const team = await this.dataSource
      .getRepository(Team)
      .findOneBy({ id: employee.teamId });
    const defect = await this.dataSource
      .getRepository(Defect)
      .findOneBy({ id: defectId });
    if (!team || !defect || !team.products.includes(defect.product)) {
      throw notFound();
    }
    return { defect, employee };
  }
}
