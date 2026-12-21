import { MigrationInterface, QueryRunner } from 'typeorm';

/** Production runs with `synchronize` off, so the defect schema ships as a migration. */
export class AddDefects1766300000000 implements MigrationInterface {
  name = 'AddDefects1766300000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "employees" ADD COLUMN IF NOT EXISTS "teamId" uuid`,
    );
    await queryRunner.query(
      `CREATE TABLE IF NOT EXISTS "teams" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "name" character varying NOT NULL,
        "products" text array NOT NULL DEFAULT '{}',
        CONSTRAINT "PK_teams_id" PRIMARY KEY ("id")
      )`,
    );
    await queryRunner.query(
      `CREATE TABLE IF NOT EXISTS "defects" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "number" character varying NOT NULL,
        "title" character varying NOT NULL,
        "product" character varying NOT NULL,
        "status" character varying NOT NULL DEFAULT 'New',
        "severity" character varying,
        "component" character varying,
        "environment" character varying,
        "reporterName" character varying,
        "ownerName" character varying,
        "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "UQ_defects_number" UNIQUE ("number"),
        CONSTRAINT "PK_defects_id" PRIMARY KEY ("id")
      )`,
    );
    await queryRunner.query(
      `CREATE TABLE IF NOT EXISTS "defect_comments" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "defectId" uuid NOT NULL,
        "authorUserId" uuid NOT NULL,
        "authorName" character varying NOT NULL,
        "body" text NOT NULL,
        "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_defect_comments_id" PRIMARY KEY ("id")
      )`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_defect_comments_defectId" ON "defect_comments" ("defectId")`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "defect_comments"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "defects"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "teams"`);
    await queryRunner.query(
      `ALTER TABLE "employees" DROP COLUMN IF EXISTS "teamId"`,
    );
  }
}
