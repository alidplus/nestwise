# Scaffold

Generate a module, entity, DTOs, and tests that follow `ARCHITECTURE.md` and [quality-floor.md](quality-floor.md).

## When to use

- `plan` (or an obvious small addition) has named the files
- The user asks to add an entity, module, or endpoint

## Before writing

Load the quality floor. Match the persistence, validation, and layering already recorded in `ARCHITECTURE.md`. Do not introduce Prisma, CQRS, or a microservice in a scaffold. Those are ADR decisions.

Default shape, adjusted to the paths in `ARCHITECTURE.md`:

```text
src/<context>/
  <context>.module.ts
  domain/<aggregate>.ts
  application/<use-case>.service.ts
  application/dto/<action>.dto.ts
  application/dto/<aggregate>.response.dto.ts
  infrastructure/<aggregate>.orm-entity.ts
  infrastructure/<aggregate>.repository.ts
  presentation/<context>.controller.ts
  application/<use-case>.service.spec.ts
```

## Rules for the generated code

- The module exports application services only. It does not export repositories.
- The controller injects the application service. It does not inject a repository. It does not call `.save()`.
- `@Body()` and `@Query()` parameters are DTO classes. Every field has a `class-validator` decorator.
- HTTP responses return response DTOs. The ORM entity never leaves the infrastructure folder.
- Two or more writes go through `DataSource.transaction` (TypeORM) or the equivalent already chosen in an ADR.
- Configuration comes from `ConfigService`. No `process.env` in the new files.
- The controller or the method has `@UseGuards(...)` unless `ARCHITECTURE.md` says the route is public, in which case mark it with the project's public decorator.
- Domain invariants live in the domain type or domain service and have a unit test that fails when the invariant is broken.
- Imports stay inside the context, plus `mayImport` and `shared` from `nestwise.config.json`.

## After writing

Run `npx nestwise check` on the new folder. Fix every P0 and P1 before handing back. Tell the user what was generated and which command proves it (`check`, plus the unit test command from `ARCHITECTURE.md`).

## Do not

- Generate a generic `BaseRepository<T>`
- Add a `SharedModule` to re-export the new module
- Put the ORM decorators on the domain type "for convenience"
- Leave `// TODO: add validation`
