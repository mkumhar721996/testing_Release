import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';

@Entity('defect_comments')
export class DefectComment {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column({ type: 'uuid' })
  defectId!: string;

  @Column({ type: 'uuid' })
  authorUserId!: string;

  /** The author's name, copied when the comment is written. */
  @Column({ type: 'varchar' })
  authorName!: string;

  @Column({ type: 'text' })
  body!: string;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;
}
