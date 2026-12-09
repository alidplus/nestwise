# 0002. TypeORM

- Status: accepted
- Date: 2026-12-09
- Stage: MVP

## Context

The app needs Postgres, migrations, and transactions. Prisma would also do this. Nothing in the domain needs Prisma's client shape.

## Decision

TypeORM 0.3 with `synchronize: false` and a migration per schema change. Repositories hide the ORM entities. Domain types do not carry column decorators.

## Consequences

- Easier: the default Nestwise teaches. Transactions are `DataSource.transaction`.
- Harder: entity classes and domain types are two shapes, mapped in the repository.
- Not doing: Prisma, `synchronize: true`, a generic `BaseRepository`.
