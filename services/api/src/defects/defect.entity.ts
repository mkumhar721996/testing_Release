import {
  Column,
  CreateDateColumn,
  Entity,
  Generated,
  PrimaryGeneratedColumn,
} from 'typeorm';

@Entity('defects')
export class Defect {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  /** Display key is `DEF-${number}`. */
  @Column({ type: 'int', unique: true })
  @Generated('increment')
  number!: number;

  @Column()
  title!: string;

  @Column({ type: 'varchar' })
  product!: string;

  @Column({ type: 'varchar' })
  status!: string;

  @Column({ type: 'varchar' })
  severity!: string;

  @Column({ type: 'varchar' })
  component!: string;

  @Column({ type: 'varchar', nullable: true })
  environment!: string | null;

  @Column({ type: 'varchar' })
  reporterName!: string;

  @Column({ type: 'varchar', nullable: true })
  ownerName!: string | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;
}
