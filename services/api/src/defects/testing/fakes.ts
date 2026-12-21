import { DefectAttachmentStorage } from '../defect-attachment-storage';

export class InMemoryDefectAttachmentStorage extends DefectAttachmentStorage {
  readonly objects = new Map<string, { body: Buffer; contentType: string }>();

  async put(key: string, body: Buffer, contentType: string): Promise<void> {
    this.objects.set(key, { body, contentType });
  }

  async remove(key: string): Promise<void> {
    this.objects.delete(key);
  }
}
