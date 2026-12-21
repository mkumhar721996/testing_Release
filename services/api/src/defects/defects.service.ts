import { Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { DataSource } from 'typeorm';
import { AuditEntry } from '../audit/audit-entry.entity';
import { assertAttachments, DefectInput, parseDefect } from './defect-input';
import { DefectAttachmentStorage } from './defect-attachment-storage';
import { DefectAttachment } from './defect-attachment.entity';
import { Defect } from './defect.entity';

export interface AttachmentUpload {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

@Injectable()
export class DefectsService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly storage: DefectAttachmentStorage,
  ) {}

  async report(
    input: Partial<DefectInput>,
    files: AttachmentUpload[],
    actorUserId: string,
  ): Promise<Defect> {
    const fields = parseDefect(input);
    assertAttachments(files);

    const id = randomUUID();
    const stored = files.map((file) => ({
      file,
      key: `defects/${id}/${randomUUID()}`,
    }));
    const uploaded: string[] = [];
    try {
      for (const { file, key } of stored) {
        await this.storage.put(key, file.buffer, file.mimetype);
        uploaded.push(key);
      }
      return await this.dataSource.transaction(async (em) => {
        const saved = await em.save(Defect, {
          id,
          reporterUserId: actorUserId,
          ...fields,
          status: 'open',
        });
        for (const { file, key } of stored) {
          await em.save(DefectAttachment, {
            id: randomUUID(),
            defectId: id,
            storageKey: key,
            name: file.originalname,
            contentType: file.mimetype,
            sizeBytes: file.size,
          });
        }
        await em.save(AuditEntry, {
          actorUserId,
          entity: 'defect',
          entityId: id,
          action: 'create',
          changes: {
            ...fields,
            attachments: stored.map(({ file, key }) => ({
              name: file.originalname,
              key,
            })),
          },
        });
        return saved;
      });
    } catch (err) {
      await Promise.all(
        uploaded.map((key) => this.storage.remove(key).catch(() => undefined)),
      );
      throw err;
    }
  }
}
