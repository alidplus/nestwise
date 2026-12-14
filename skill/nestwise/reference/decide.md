# Decide

Write an Architecture Decision Record. An ADR records a choice, the context that forced it, and the consequences. It is not a design essay.

## When to use

- `plan`, `shape`, or `evolve` said an ADR is required
- The user is choosing between two real options (TypeORM or Prisma, monolith or service, session or JWT)
- You are about to do something `ARCHITECTURE.md` currently forbids

## Load

When the topic is a row in the decision table in [modeling-questions.md](modeling-questions.md), load that file and ask that row's question if it is still open. Do not run the whole question loop. Load [model.md](model.md) when the ADR changes a subdomain type, an aggregate boundary, a context-map relationship, or whether `ddd` or `specs` is on. Load [spec-format.md](spec-format.md) when the ADR changes where specs live, which contexts are spec-governed, or whether an amend needs an ADR.

Must produce the ADR file, and the update that row records: `presets`, `specPrefix`, `dependsOn`, the context map, the subdomains table, the `specs` block, or the validation section. A core context keeps `"presets": ["ddd", "specs"]` unless an ADR turned `specs` off. Turning `ddd` or `specs` on for a supporting or generic context is this ADR, not a silent edit. An amend to a spec needs an ADR only when it changes an invariant, retires a rule people rely on, or touches another context. Otherwise the spec's Changes line is enough. If the question is still open after you ask, write the assumed default in `DOMAIN.md` Open Questions and do not pretend the ADR is accepted.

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
