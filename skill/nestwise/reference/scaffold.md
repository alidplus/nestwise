# Scaffold

`scaffold [target]` implements whatever an approved `plan` (or an obvious small addition) names. That includes a feature module and the project or infra artifacts the plan lists: a Dockerfile, `.dockerignore`, compose file, CI workflow, health or readiness endpoint, config schema entry, migration script, and anything similar.

Follow `ARCHITECTURE.md`, [layout.md](layout.md), and [quality-floor.md](quality-floor.md). Do not introduce Prisma, CQRS, or a microservice. Those are ADR decisions (`decide`), not a scaffold.

## When to use

- `plan` (or an obvious small addition) has named the files
- The user asks to add an entity, module, or endpoint
- The user asks to add the Dockerfile, compose file, workflow, health endpoint, config entry, or migration the plan already approved

## Before writing

Load the quality floor and [layout.md](layout.md). Match the persistence and validation already recorded in `ARCHITECTURE.md`. Place every file where layout.md says. A context is `src/<subdomain>/<context>/`, even when the subdomain has only one context. One folder per aggregate and per use case. Reads that skip the aggregate go in `application/queries/`. The ORM entity goes only in `infrastructure/persistence/`.

## Feature modules

The Nest module is `<context>.module.ts` at the context root. It exports only what `public-api.ts` names. Do not add `index.ts`.

## Rules for the generated code

- The module exports application services only. It does not export repositories.
- The controller injects the application service. It does not inject a repository. It does not call `.save()`.
- `@Body()` and `@Query()` parameters are input types in the validation library `ARCHITECTURE.md` names. When it names none, use `class-validator` on every field.
- HTTP responses return response types. The ORM entity never leaves `infrastructure/persistence/`.
- Two or more writes go through `DataSource.transaction` (TypeORM) or the equivalent already chosen in an ADR.
- Configuration comes from `ConfigService`. No `process.env` in the new files.
- The controller or the method has `@UseGuards(...)` unless `ARCHITECTURE.md` says the route is public, in which case mark it with the project's public decorator.
- Domain invariants live in the domain type or domain service and have a unit test that fails when the invariant is broken.
- Imports stay inside the context, plus `mayImport` through the other context's `public-api.ts`, plus `shared` from `nestwise.config.json`.

## Infra artifacts

Write only what the plan names. Follow `ARCHITECTURE.md` and that plan.

- No secret in an image, a compose file, or a workflow. The checker rule is `hardcoded-secret`. Configuration is read through the config module. No `process.env` in new TypeScript.
- Do not add a deployable or split a process. A second service, a worker process, or a split of two contexts needs a `decide` ADR first.
- Pin the base image by tag. Run the process as a non-root user.
- `.dockerignore` excludes `.env*`.
- A health or readiness route follows the same controller rules as any other route: DTO in, response DTO out, guard unless `ARCHITECTURE.md` marks it public.
- Keep a migration strategy the code already has, such as `migrationsRun: true`. Do not add a second migrator beside it.

## After writing

Run `npx nestwise check` on the paths you wrote. Fix every P0 and P1 before handing back. Tell the user what was generated and which command proves it (`check`, plus the unit test command from `ARCHITECTURE.md` when the target is a module).

## Do not

- Generate a generic `BaseRepository<T>`
- Add a `SharedModule` to re-export the new module
- Put the ORM decorators on the domain type "for convenience"
- Leave `// TODO: add validation`
