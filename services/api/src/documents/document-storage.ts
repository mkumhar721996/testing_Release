/** Object Storage for HR record documents (ADR-0041). Read only through the API. */
export abstract class DocumentStorage {
  abstract put(key: string, body: Buffer, contentType: string): Promise<void>;
  abstract get(key: string): Promise<Buffer>;
  abstract remove(key: string): Promise<void>;
}
