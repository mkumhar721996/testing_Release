import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
} from 'typeorm';

@Entity('defects')
export class Defect {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  /** The human-facing number, for example DEF-1042. */
  @Column({ type: 'varchar', unique: true })
  number!: string;

  @Column({ type: 'varchar' })
  title!: string;

  /** The product the defect is against; a team sees it only when it owns this product. */
  @Column({ type: 'varchar' })
  product!: string;

  @Column({ type: 'varchar', default: 'New' })
  status!: string;

  @Column({ type: 'varchar' })
  severity!: string;

  @Column({ type: 'varchar', nullable: true })
  component!: string | null;

  @Column({ type: 'varchar', nullable: true })
  environment!: string | null;

  @Column({ type: 'varchar' })
  reporterName!: string;

  @Column({ type: 'varchar', nullable: true })
  ownerName!: string | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;
}
