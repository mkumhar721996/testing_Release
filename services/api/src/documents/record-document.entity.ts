import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';

/** A document on an employee record. Metadata only; bytes live in Object Storage (ADR-0041). */
@Entity('record_documents')
export class RecordDocument {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column({ type: 'uuid' })
  employeeId!: string;

  /** 'Contract' | 'ID' | 'Certificate'. */
  @Column({ type: 'varchar' })
  category!: string;

  @Column({ type: 'varchar' })
  fileName!: string;

  @Column({ type: 'varchar' })
  contentType!: string;

  @Column({ type: 'int' })
  sizeBytes!: number;

  @Column({ type: 'varchar' })
  storageKey!: string;

  @Column({ type: 'uuid' })
  uploadedByUserId!: string;

  /** The uploader's employee display name at upload time. */
  @Column({ type: 'varchar', nullable: true })
  uploadedByName!: string | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;
}
