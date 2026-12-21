# API Service (`comp_api_service`)

Core business logic backend: authentication/authorization, RBAC, business record CRUD,
workflow/task management, search & filtering, reporting, audit logging, document metadata,
and API integrations. See `.arc/decisions/ADR-0002-api-service.md`.

- Language: TypeScript
- Framework: NestJS
- Database: PostgreSQL (via TypeORM)

## Commands

```bash
pnpm install
pnpm run build      # compile to dist/
pnpm test           # unit tests (jest)
pnpm run test:e2e   # e2e tests (jest + supertest)
pnpm run start:dev  # local dev server
```

Copy `.env.example` to `.env` and adjust database connection settings as needed.

## Deploying employee record documents

- Create an S3 bucket for record documents, separate from the receipts bucket, with public
  access blocked, and set `DOCUMENTS_BUCKET` to its name. The API refuses uploads and
  downloads while it is unset. The service role needs `s3:PutObject`, `s3:GetObject` and
  `s3:DeleteObject` on it.
- Optionally set `DOCUMENTS_KMS_KEY_ID` to encrypt objects with SSE-KMS (the role also needs
  `kms:GenerateDataKey` and `kms:Decrypt` on the key); otherwise SSE-S3 (AES256) is used.
- The `record_documents` table is created by TypeORM `synchronize`, which is off when
  `NODE_ENV=production`. Create the table in production before release, from the
  `RecordDocument` entity (`src/documents/record-document.entity.ts`).
- Uploads accept PDF, DOCX, JPG and PNG up to 10 MB, and the file's leading bytes must match
  its declared type.
