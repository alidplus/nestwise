# Critique

A scored review of the architecture against the business. This is not the technical audit. `audit` asks "is this safe and correct?". `critique` asks "does this shape still match the business, and will it still match in a year?".

## When to use

- After `shape`, before a large build
- When the codebase has grown for a while and the contexts feel accidental
- Before a pricing, tenancy, or compliance change

## Load

Load [model.md](model.md) before scoring. Load the six checks in [modeling-questions.md](modeling-questions.md) (p.490, paraphrased) and score them as the single Model dimension below. Do not interview, and do not invent a missing core, language, or context map. Point at Open Questions instead.

The checker enforces the syntax of that model only on contexts whose presets include `ddd`. The rule ids are in [model-rules.md](model-rules.md). Use those findings as evidence. They do not score whether the model is the right one.

Must produce the score, the table, and the Keep / Change / Do not build yet lists. The Model row is one of the dimensions in the mean. Do not rewrite code.

## Read first

`BUSINESS.md`, `DOMAIN.md`, `ARCHITECTURE.md`, the ADRs, and the module graph (imports in `*.module.ts`). Run `npx nestwise check` and use the findings as evidence, not as the score.

## Rubric

Score each dimension 0–5. A 5 is specific and evidenced. A 0 means the dimension was ignored.

| Dimension | 5 looks like |
|---|---|
| Value-stream fit | Every context exists because a value stream needs a language and a consistency boundary. |
| Stage fit | The patterns match the growth stage. MVP is a modular monolith. Microservices, CQRS, and event sourcing appear only with an ADR tied to a real constraint. |
| Language | Class names, routes, and events use the glossary. No parallel vocabularies for the same idea. |
| Boundaries | Cross-context imports match `mayImport`. No shared tables, no `forwardRef` to fake a boundary. |
| Tenancy and pricing | Tenant, plan, and money rules live in one place and are enforced on the write path, not only in the UI. |
| Change slope | A likely next feature (the next item in the roadmap) has an obvious home. |
| Operability | Failures are visible: logs, health, and a defined error contract. Not gold-plated tracing. |
| Honesty of docs | `ARCHITECTURE.md` describes the code that exists. Drift is listed, not papered over. |
| Model | The six checks in modeling-questions.md: a drawable context map, one language, a named core that received the effort, technology that serves the model, the skills on the team, and developers who treat the domain as the point. |

Overall is the mean, reported as a score out of 100 (mean / 5 × 100).

## Output

Lead with the score and the single most important mismatch. Then a table of dimensions with one sentence of evidence each. Then, in order:

1. **Keep** — decisions that are doing real work and should not be "cleaned up".
2. **Change** — at most three moves, each with the context it affects and whether it needs an ADR.
3. **Do not build yet** — capabilities the stage does not justify.

Do not rewrite code in this command. Offer `plan` or `evolve` for the top change.
