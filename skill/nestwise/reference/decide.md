# Decide

Write an Architecture Decision Record. An ADR records a choice, the context that forced it, and the consequences. It is not a design essay.

## When to use

- `plan`, `shape`, or `evolve` said an ADR is required
- The user is choosing between two real options (TypeORM or Prisma, monolith or service, session or JWT)
- You are about to do something `ARCHITECTURE.md` currently forbids

## Rules of the choice

- Default to the simpler tool that meets the constraint. TypeORM over Prisma when either would do. A modular monolith over microservices until a deploy, scale, or organizational boundary is real. CRUD services over CQRS until reads and writes have different models.
- The growth stage in `BUSINESS.md` is an input. "We might need it later" is not a reason.
- If the user has already chosen, record their choice. Do not relitigate it. You may note the cost.

## File

`docs/decisions/NNNN-kebab-title.md`, where NNNN is the next number.

```markdown
# NNNN. Title

- Status: accepted
- Date: YYYY-MM-DD
- Stage: MVP | Growth | Scale

## Context

What business or technical force requires a decision now. Facts only.

## Decision

The choice, in one paragraph. Name the modules it applies to.

## Consequences

- What becomes easier
- What becomes harder
- What we are explicitly not doing
```

Link the ADR from `ARCHITECTURE.md`. If the decision changes allowed imports, update `nestwise.config.json` in the same change.

## Output

The file path, the decision in one sentence, and whether any code now contradicts it.
