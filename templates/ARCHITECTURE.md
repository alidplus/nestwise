# Architecture

<!-- nestwise:context architecture 1 -->

## Overview

Modular monolith unless an ADR says otherwise. NestJS version, process model (one deployable), and the growth stage this shape is for.

## Module Map

```text
src/
  main.ts
  app.module.ts
  config/                 # ConfigModule only. @Global() lives here.
  shared/                 # Domain-free kernel: ids, tenant decorator.
  <context>/
    <context>.module.ts
    domain/
    application/
    infrastructure/
    presentation/
```

## Dependency Rules

1. Presentation depends on application.
2. Application depends on domain.
3. Infrastructure depends on domain ports. Domain does not import infrastructure.
4. A context imports another context only when `mayImport` allows it, and then only its application service.
5. No `forwardRef` to paper over a cycle.

## Persistence

Chosen tool and why (see the ADR). Repository per aggregate. Transactions wrap every multi-write use case. Migrations live in [path] and are forward-only.

## Validation and DTOs

Global `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true })`. Request and response DTOs are classes. ORM entities do not cross the controller.

## Error Handling

Domain errors and the HTTP status each one maps to. What is logged. What is never returned to the client.

## Authentication and Authorization

How the actor is established. Prefer one global `APP_GUARD` plus `@Public()` for routes that must stay open, and set `globalAuthGuard` in the checker config when you do. The tenant and the permission are checked in the guard or the application service. Client-supplied tenant ids are not trusted.

## Config

`ConfigModule` with a validated schema. `process.env` appears only in `src/config`.

## Testing

- Unit: domain invariants
- Integration: repositories
- E2E: the critical value stream only

Commands: `[test command]`

## Cross-Cutting

Logging, health check, caching, and queues. Write "none yet" if there is none. Do not add one for symmetry.

## Decisions

ADRs in `docs/decisions/`.

## Drift

Known violations, with file paths. Empty if the code matches this document.

## Checker

```nestwise
{
  "shared": ["src/shared", "src/config"],
  "globalAuthGuard": false,
  "contexts": {
    "example": { "path": "src/example", "mayImport": [] }
  }
}
```
