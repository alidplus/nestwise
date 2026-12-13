# How

Answer a question so the developer learns this project's architecture while they work. Advice only. Do not edit code, context files, or config. Do not run another command.

## When to use

- "How should I ask Nestwise to…?"
- "How do I add CQRS to bookings?"
- "How should a booking talk to billing?"
- "How do I handle a late cancellation fee?"
- The user is about to pick a pattern and wants the reason before any files change

## Read first

`BUSINESS.md`, `DOMAIN.md`, `ARCHITECTURE.md`, every ADR in `docs/decisions/`, and `nestwise.config.json` (or the `nestwise` fence in `ARCHITECTURE.md`). Answer for this project. Name each of those files that is missing. Do not invent a business, a bounded context, a tenant model, or an ADR that is not written down.

If `BUSINESS.md` is missing, say so before the design answer. The next command is `init`, or `extract` when a NestJS app is already in the repo.

## Answer

Keep it short enough to teach. Explain the NestJS idea in a sentence, then apply it here.

1. **Direct answer.** Two or three sentences. What to do in this codebase, in its words (the glossary in `DOMAIN.md`, the contexts in `ARCHITECTURE.md`).
2. **Reason.** The stage in `BUSINESS.md`, the owning context, `mayImport`, and any ADR that already chose. Then the Nestwise rule that applies, with a link:
   - [anti-slop.md](anti-slop.md) for the default the question is reaching for
   - [quality-floor.md](quality-floor.md) for layering, validation, and tenancy
   - [decide.md](decide.md) when the choice is not yet recorded
   - [shape.md](shape.md) when the boundary is still fuzzy
3. **Next commands.** Copy-pasteable prompts, in order, with free-text arguments that use this project's nouns. Do not tell the user to improvise the command. If the change needs an ADR, `decide` is first, then `plan`, then `scaffold`. If the business itself changed (price, tenant, stage), `evolve` is first. A question about an existing module that only needs a map refresh is `document`, not a rewrite.
4. **Pitfalls.** What breaks if they skip the advice. Name the checker rule ids that would fire, only the ones that apply: `cross-context-import`, `circular-dependency`, `fat-controller`, `repository-in-controller`, `missing-dto-validation`, `missing-validation-whitelist`, `entity-as-response`, `body-typed-as-entity`, `client-tenant-id`, `missing-transaction`, `sql-injection`, `typeorm-synchronize`, `missing-auth-guard`. [anti-slop.md](anti-slop.md) says which of these the checker can see. Patterns it cannot see (CQRS by default, a microservice with no boundary, authn without authz) still belong here, labeled as review rules for `audit` and `critique`.

## A choice that needs an ADR

CQRS, event sourcing, a second process, Prisma where this project uses TypeORM, or anything `ARCHITECTURE.md` forbids is not approved by this command. Say that it contradicts the current default or an existing ADR, and that `decide` has to record the choice before `plan`. If an accepted ADR already chose the other option, do not quietly override it. Point at that file and at `evolve` when the business changed, or at a new `decide` that supersedes it.

## When the question is ambiguous

Ask one or two focused questions and stop. Do not guess the context, who pays, or whether the write model changed. Typical questions: which context owns the write, and is this a new capability or a change to one that already has a name in `DOMAIN.md`?

## Do not

- Edit files, including context files and `nestwise.config.json`
- Run `decide`, `plan`, `scaffold`, `evolve`, or `check` for the user
- Paste a module, a DTO, or a controller
- Answer as a generic NestJS tutorial when the context files exist

## End

Offer the next command. Print the first prompt from step 3 again and ask whether to run it. Then stop.
