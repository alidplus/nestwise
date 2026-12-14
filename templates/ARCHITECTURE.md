# Architecture

<!-- nestwise:context architecture 1 -->

## Overview

Modular monolith unless an ADR says otherwise. NestJS version, process model (one deployable), and the growth stage this shape is for.

## Layout

Follow `skill/nestwise/reference/layout.md` (the installed skill's `reference/layout.md`). One skeleton at every stage. A folder exists only when it has a file. Every context is nested inside its subdomain, even when it is the only one. `shared-kernel/` appears only after an ADR. Fill this tree from the Subdomains table in BUSINESS.md. This tree is the project's real one:

```text
src/
  main.ts
  app.module.ts
  platform/                 # config, database, http, health. No domain words.
  <subdomain>/
    <context>/
      <context>.module.ts
      public-api.ts
      specs/                 # living specs, markdown only, when this context uses the specs preset
      domain/
      application/
      infrastructure/
      presentation/
```

## Dependency Rules

1. Presentation depends on application.
2. Application depends on domain.
3. Infrastructure depends on domain ports. Domain does not import infrastructure.
4. A context imports another context only when `mayImport` allows it, and then only that context's `public-api.ts`.
5. No `forwardRef` to paper over a cycle.

## Persistence

Chosen tool and why (see the ADR). Repository per aggregate, port in `domain/<aggregate>/`, adapter in `infrastructure/persistence/`. Transactions wrap every multi-write use case. Migrations live in `platform/database/migrations` and are forward-only.

## Validation and DTOs

Global `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true })`. Request and response DTOs are classes. ORM entities do not cross the controller.

## Error Handling

Domain errors and the HTTP status each one maps to. What is logged. What is never returned to the client.

## Authentication and Authorization

How the actor is established. Prefer one global `APP_GUARD` plus `@Public()` for routes that must stay open, and set `globalAuthGuard` in the checker config when you do. The tenant and the permission are checked in the guard or the application service. Client-supplied tenant ids are not trusted.

## Config

`ConfigModule` with a validated schema. `process.env` appears only in `platform/config`.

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
  "layout": {
    "platform": "src/platform",
    "maxFilesPerFolder": 12,
    "publicApiFile": "public-api.ts"
  },
  "shared": ["src/platform"],
  "subdomains": {
    "billing": { "type": "core", "path": "src/billing" }
  },
  "contexts": {
    "billing": {
      "subdomain": "billing",
      "path": "src/billing/billing",
      "presets": ["ddd", "specs"],
      "specPrefix": "BIL",
      "aggregates": { "Invoice": { "orm": ["InvoiceOrmEntity"] } },
      "mayImport": [],
      "dependsOn": []
    }
  },
  "glossary": "DOMAIN.md",
  "specs": {
    "path": "specs",
    "watch": ["domain", "application", "presentation"],
    "staleAfterCommits": 5
  },
  "globalAuthGuard": false
}
```

`mayImport` still loads on its own. `dependsOn` is the named form: `{ "context", "relationship" }`. A relationship other than `separate-ways` is also an allowed import. Add `layout.sharedKernel` only after an ADR creates that folder. The `ddd` preset is on for a context in a core subdomain, and off for supporting and generic contexts unless an ADR turns it on. The `specs` preset defaults on for those same core contexts and does not require `ddd`. `specPrefix` is the criterion id prefix. Spec files, when this project writes them, follow `templates/spec.md`.
