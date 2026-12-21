import { NotFoundException } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { Actor } from '../access/permissions';
import { Employee } from '../employees/employee.entity';
import { Defect } from './defect.entity';
import { Team } from './team.entity';

export const defectNotFound = () =>
  new NotFoundException({ code: 'defect_not_found' });

/**
 * Loads a defect only when the actor's team owns its product. An unknown
 * defect and an unowned one fail identically, so existence is not revealed.
 */
export async function loadVisibleDefect(
  em: EntityManager,
  defectId: string,
  actor: Actor,
): Promise<{ defect: Defect; viewer: Employee }> {
  const defect = await em.findOneBy(Defect, { id: defectId });
  if (!defect || actor.employeeId === null) throw defectNotFound();
  const viewer = await em.findOneBy(Employee, { id: actor.employeeId });
  const team = viewer?.teamId
    ? await em.findOneBy(Team, { id: viewer.teamId })
    : null;
  if (!viewer || !team?.products.includes(defect.product)) {
    throw defectNotFound();
  }
  return { defect, viewer };
}
