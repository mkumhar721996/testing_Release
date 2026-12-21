import { DocumentStorage } from '../document-storage';

export class InMemoryDocumentStorage extends DocumentStorage {
  readonly objects = new Map<string, { body: Buffer; contentType: string }>();

  async put(key: string, body: Buffer, contentType: string): Promise<void> {
    this.objects.set(key, { body, contentType });
  }

  async get(key: string): Promise<Buffer> {
    const found = this.objects.get(key);
    if (!found) throw new Error('not found');
    return found.body;
  }

  async remove(key: string): Promise<void> {
    this.objects.delete(key);
  }
}
