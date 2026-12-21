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

  /** The author's name when the comment was written, so a rename does not change it. */
  @Column({ type: 'varchar' })
  authorName!: string;

  @Column({ type: 'text' })
  body!: string;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;
}
