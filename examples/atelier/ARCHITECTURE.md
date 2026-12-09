# Architecture

## Overview

Modular monolith on NestJS 11. One Node process, one Postgres database. Stage: MVP. Contexts are folders, not services.

## Module Map

```text
src/
  main.ts
  app.module.ts
  config/                 # @Global ConfigModule. Validated env.
  shared/                 # Actor, session token, guards. No feature imports.
  identity/
  tenancy/
  engagements/            # mayImport tenancy
  billing/                # mayImport tenancy, not engagements
  database/migrations/
```

## Dependency Rules

1. Presentation depends on application.
2. Application depends on domain and on its own repository.
3. Infrastructure implements persistence. Domain does not import TypeORM.
4. Engagements and billing may import tenancy's application service. Nothing else crosses a context.
5. No `forwardRef`.

## Persistence

TypeORM 0.3. See `docs/decisions/0002-typeorm.md`. `synchronize: false`. Migrations live in `src/database/migrations` and are forward-only in production. Repositories are per aggregate and are not exported from the module. Tenancy exports `MembershipService` only.

## Validation and DTOs

Global `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true })`. Request DTOs are classes with class-validator decorators. Responses are plain interfaces. ORM entities do not cross a controller.

## Error Handling

`DomainError` becomes HTTP 400 via `DomainExceptionFilter`. Auth failures use Nest HTTP exceptions. Clients never receive a stack.

## Authentication and Authorization

`APP_GUARD` is `SessionGuard` (`globalAuthGuard: true`). `@Public()` marks register, login, and health. Tenant-scoped routes add `TenantGuard`. The tenant id is the `tenantId` claim, minted by tenancy after a membership check. See `docs/decisions/0003-organization-session.md` for the one route that accepts an organization id from the URL.

## Config

`ConfigModule` validates `DATABASE_URL`, `SESSION_SECRET`, and `PORT` in `src/config/env.ts`. No `process.env` elsewhere.

## Testing

- Unit: `User` and `Invoice` invariants (`*.spec.ts`, run from the Nestwise repo with `npm test`)
- Integration: not in this slice
- E2E: not in this slice

Commands: from the Nestwise repo, `npm test` and `npx nestwise check examples/atelier` (or `node checker/dist/cli.js check examples/atelier` before publish).

## Cross-Cutting

Health check at `GET /health`. No cache, no queue.

## Decisions

ADRs in `docs/decisions/`.

## Drift

None.

## Checker

```nestwise
{
  "shared": ["src/shared", "src/config"],
  "globalAuthGuard": true,
  "contexts": {
    "identity": { "path": "src/identity", "mayImport": [] },
    "tenancy": { "path": "src/tenancy", "mayImport": [] },
    "engagements": { "path": "src/engagements", "mayImport": ["tenancy"] },
    "billing": { "path": "src/billing", "mayImport": ["tenancy"] }
  }
}
```
