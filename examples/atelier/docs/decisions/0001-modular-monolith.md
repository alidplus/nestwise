# 0001. Modular monolith

- Status: accepted
- Date: 2026-12-09
- Stage: MVP

## Context

Atelier is one product with four contexts and one team. A network boundary would split the membership check from the invoice write before either side has a scaling story.

## Decision

One NestJS process. Bounded contexts are folders with an explicit `mayImport` list. A second process requires a new ADR.

## Consequences

- Easier: one database transaction can still cover a single context. Deploys stay one artifact.
- Harder: a hot context cannot scale alone.
- Not doing: microservices, a message broker, or CQRS.
