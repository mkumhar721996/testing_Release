import { NotFoundException } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { Actor } from '../access/permissions';
import { Employee } from '../employees/employee.entity';
import { Defect } from './defect.entity';
import { Team } from './team.entity';

export const defectNotFound = () =>
  new NotFoundException({ code: 'defect_not_found' });

/**
 * Loads the defect and the actor's employee row, and refuses unless the
 * actor's team owns the defect's product. An unknown and an unowned defect
 * give the same 404, so a team cannot tell the defect exists.
 */
export async function loadOwnedDefect(
  em: EntityManager,
  defectId: string,
  actor: Actor,
): Promise<{ defect: Defect; employee: Employee }> {
  const employee = actor.employeeId
    ? await em.findOneBy(Employee, { id: actor.employeeId })
    : null;
  const team = employee?.teamId
    ? await em.findOneBy(Team, { id: employee.teamId })
    : null;
  const defect = team ? await em.findOneBy(Defect, { id: defectId }) : null;
  if (!employee || !team || !defect || !team.products.includes(defect.product)) {
    throw defectNotFound();
  }
  return { defect, employee };
}
