import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity('teams')
export class Team {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column()
  name!: string;

  /** The products this team owns. */
  @Column({ type: 'text', array: true, default: () => "'{}'" })
  products!: string[];
}
