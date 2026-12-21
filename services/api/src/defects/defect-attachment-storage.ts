/** Object Storage for defect attachment files (ADR-0041). */
export abstract class DefectAttachmentStorage {
  abstract put(key: string, body: Buffer, contentType: string): Promise<void>;
  abstract remove(key: string): Promise<void>;
}
