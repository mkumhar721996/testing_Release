import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'crypto';
import { DataSource, Repository } from 'typeorm';
import { Actor, can } from '../access/permissions';
import { AuditEntry } from '../audit/audit-entry.entity';
import { Employee } from '../employees/employee.entity';
import { assertDocument, parseCategory } from './document-input';
import { DocumentStorage } from './document-storage';
import { RecordDocument } from './record-document.entity';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface DocumentUpload {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

/** A document as shown to the client: never the storage key. */
export interface DocumentView {
  id: string;
  category: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  uploadedByName: string | null;
  createdAt: Date;
}

export interface DocumentList {
  scope: 'all' | 'own' | 'none';
  canUpload: boolean;
  documents: DocumentView[];
}

const view = (d: RecordDocument): DocumentView => ({
  id: d.id,
  category: d.category,
  fileName: d.fileName,
  contentType: d.contentType,
  sizeBytes: d.sizeBytes,
  uploadedByName: d.uploadedByName,
  createdAt: d.createdAt,
});

const notFound = () => new NotFoundException({ code: 'not_found' });

@Injectable()
export class DocumentsService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(RecordDocument)
    private readonly docs: Repository<RecordDocument>,
    @InjectRepository(Employee)
    private readonly employees: Repository<Employee>,
    private readonly storage: DocumentStorage,
  ) {}

  /** Visibility is decided here from the pure policy; a non-HR caller gets an empty list, never an error. */
  async list(actor: Actor, employeeId: string): Promise<DocumentList> {
    const employee = await this.findEmployee(employeeId);
    if (actor.role === 'hr_admin' && !employee) throw notFound();
    const target = employee && {
      employeeId: employee.id,
      managerEmployeeId: employee.managerId,
    };
    if (!target || !can(actor, 'documents:read', target)) {
      return { scope: 'none', canUpload: false, documents: [] };
    }
    const rows = await this.docs.find({
      where: { employeeId: target.employeeId },
      order: { createdAt: 'DESC' },
    });
    return {
      scope: actor.role === 'hr_admin' ? 'all' : 'own',
      canUpload: can(actor, 'documents:upload', target),
      documents: rows.map(view),
    };
  }

  async upload(
    actor: Actor,
    employeeId: string,
    body: { category?: unknown },
    file: DocumentUpload | undefined,
  ): Promise<DocumentView> {
    if (!file) {
      throw new BadRequestException({ code: 'document_file_required' });
    }
    assertDocument(file);
    const category = parseCategory(body?.category);

    const uploader = actor.employeeId
      ? await this.employees.findOneBy({ id: actor.employeeId })
      : null;
    const id = randomUUID();
    const key = `documents/${employeeId}/${randomUUID()}`;
    await this.storage.put(key, file.buffer, file.mimetype);
    try {
      return await this.dataSource.transaction(async (em) => {
        const saved = await em.save(RecordDocument, {
          id,
          employeeId,
          category,
          fileName: file.originalname,
          contentType: file.mimetype,
          sizeBytes: file.size,
          storageKey: key,
          uploadedByUserId: actor.id,
          uploadedByName: uploader?.displayName ?? null,
        });
        await em.save(AuditEntry, {
          actorUserId: actor.id,
          entity: 'employee_document',
          entityId: id,
          action: 'create',
          changes: {
            employeeId,
            category,
            fileName: file.originalname,
            sizeBytes: file.size,
          },
        });
        return view(saved);
      });
    } catch (err) {
      await this.storage.remove(key).catch(() => undefined);
      throw err;
    }
  }

  async download(
    employeeId: string,
    documentId: string,
  ): Promise<{ doc: RecordDocument; body: Buffer }> {
    if (!UUID.test(documentId)) throw notFound();
    const doc = await this.docs.findOneBy({ id: documentId, employeeId });
    if (!doc) throw notFound();
    return { doc, body: await this.storage.get(doc.storageKey) };
  }

  private findEmployee(id: string): Promise<Employee | null> {
    return UUID.test(id) ? this.employees.findOneBy({ id }) : Promise.resolve(null);
  }
}
