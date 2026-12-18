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

## Schema changes in production

This service has no migration mechanism. TypeORM `synchronize` is on except when
`NODE_ENV=production`, so production schema changes are applied by hand **before** deploying
the code that needs them.

- Mark-left (`employees.leftAt`): run this before deploying, or every employee read and write fails:

  ```sql
  ALTER TABLE employees ADD COLUMN IF NOT EXISTS "leftAt" timestamptz NULL;
  ```
