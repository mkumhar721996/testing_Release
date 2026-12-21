import { Column, CreateDateColumn, Entity, Index, PrimaryColumn } from 'typeorm';

/** Attachment metadata only; the bytes live in Object Storage (ADR-0041). */
@Entity('defect_attachments')
export class DefectAttachment {
  @PrimaryColumn({ type: 'uuid' })
  id!: string;

  @Index('IDX_defect_attachments_defectId')
  @Column({ type: 'uuid' })
  defectId!: string;

  @Column({ type: 'varchar' })
  storageKey!: string;

  @Column({ type: 'varchar' })
  name!: string;

  @Column({ type: 'varchar' })
  contentType!: string;

  @Column({ type: 'int' })
  sizeBytes!: number;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;
}
