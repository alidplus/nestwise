# Plan

Turn a feature request into a change plan that respects `ARCHITECTURE.md` and names the ADRs it needs. Do not start coding in this command.

## When to use

- A feature is understood well enough to build, and the question is where the code goes
- A bug fix will touch more than one module
- Someone asks "just add it to the user service" and that smells wrong

## Load

Load [modeling-questions.md](modeling-questions.md) for the use case in front of you. Ask only: which aggregate owns the write, which invariant id it touches, and whether another context must answer before commit or may learn later. Stay inside the five-per-round and three-round limits. Load [model.md](model.md) before you name that aggregate, that invariant, or the relationship.

Must produce the plan below. If an invariant or a relationship is still unknown, cite the Open Question and the assumed default in the plan, and do not write that default as a fact. Do not start coding.

## Read first

`BUSINESS.md`, `DOMAIN.md`, `ARCHITECTURE.md`, [layout.md](layout.md), [model.md](model.md), and any ADR under `docs/decisions/` that mentions the modules you expect to touch. If those files are missing, stop and run `init`.

## Steps

1. **Restate the capability** in one sentence, using the glossary in `DOMAIN.md`. If the request uses a synonym, switch to the ubiquitous term and say so.
2. **Name the value stream** from `BUSINESS.md`. If the feature serves none of them, say that before proposing modules.
3. **Pick the owning context and the aggregate.** Name the aggregate card and the invariant ids this change touches (`XX-1`). One aggregate owns the write. Other contexts learn about the change through a domain event or a `public-api.ts` they are already allowed to import. Check `dependsOn` and `mayImport` in `nestwise.config.json` (or the `nestwise` fence in `ARCHITECTURE.md`). If the glossary has no code name for a word you need, add the row or stop and ask.
4. **List the files.** Paths follow [layout.md](layout.md): `src/<subdomain>/<context>/domain/<aggregate>/`, one folder per use case under `application/`, reads in `application/queries/`, the ORM entity only in `infrastructure/persistence/`. Mark each as add or edit. Controllers stay thin. Inputs stay separate from entities. Tests sit beside the code, as layout.md describes. Project and infra artifacts go in the same list: Dockerfile, `.dockerignore`, compose file, CI workflow, health or readiness endpoint, config schema entry, migration script. `scaffold` is the command that writes every file this plan names.
5. **Name transactions and idempotency.** Any use case with more than one write is a transaction. Any use case a client may retry (payments, webhooks, invites) needs an idempotency key.
6. **Name the tests.** Unit tests for the invariant. One integration test for the repository. One e2e test only if this is a critical path already covered by the testing strategy.
7. **List ADRs.** A new ADR is required when the plan introduces a new context, a new datastore, a sync call that crosses a context boundary, a new authz model, or a departure from `ARCHITECTURE.md`. Otherwise say "no ADR".
8. **Sequence the work** so the domain and tests land before the controller. The last step is `npx nestwise check` on the touched paths.

## Output

```markdown
## Plan: [capability]

**Value stream:** ...
**Owning context:** ...
**Learns about it:** [other contexts and the event or service]

### Changes
- add `src/...` — ...
- edit `src/...` — ...

### Invariants
- [XX-1] ...

### Transaction and idempotency
- ...

### Tests
- ...

### ADRs
- none | `docs/decisions/NNNN-title.md` because ...

### Order
1. ...
```

Ask whether to implement. Do not scaffold in the same turn unless the user already said to build it.
