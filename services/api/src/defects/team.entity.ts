import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity('teams')
export class Team {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar' })
  name!: string;

  /** The products this team owns; its members see those products' defects. */
  @Column({ type: 'text', array: true, default: () => "'{}'" })
  products!: string[];
}
