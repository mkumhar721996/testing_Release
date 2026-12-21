import { MigrationInterface, QueryRunner } from 'typeorm';

/** Creates only the defect tables; IF NOT EXISTS because dev `synchronize` may have. */
export class CreateDefects1766000000000 implements MigrationInterface {
  name = 'CreateDefects1766000000000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(
      `CREATE TABLE IF NOT EXISTS "defects" ("id" uuid PRIMARY KEY, "reporterUserId" uuid NOT NULL, "title" varchar NOT NULL, "description" text NOT NULL, "steps" text, "severity" varchar NOT NULL, "status" varchar NOT NULL DEFAULT 'open', "createdAt" timestamptz NOT NULL DEFAULT now(), "updatedAt" timestamptz NOT NULL DEFAULT now())`,
    );
    await q.query(
      `CREATE TABLE IF NOT EXISTS "defect_attachments" ("id" uuid PRIMARY KEY, "defectId" uuid NOT NULL REFERENCES "defects"("id") ON DELETE CASCADE, "storageKey" varchar NOT NULL, "name" varchar NOT NULL, "contentType" varchar NOT NULL, "sizeBytes" int NOT NULL, "createdAt" timestamptz NOT NULL DEFAULT now())`,
    );
    await q.query(
      `CREATE INDEX IF NOT EXISTS "IDX_defect_attachments_defectId" ON "defect_attachments" ("defectId")`,
    );
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE IF EXISTS "defect_attachments"`);
    await q.query(`DROP TABLE IF EXISTS "defects"`);
  }
}
