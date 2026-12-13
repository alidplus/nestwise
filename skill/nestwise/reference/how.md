# How

`/nestwise how ...` teaches the developer how to do the next thing in **this** project by handing them Nestwise commands. The first word is `how`, including `how to ...`, `how should I ...`, and `how do I ...`.

You MUST follow this file. Never answer from general knowledge. Never write a generic tutorial. Never dump code. Never edit files. Never run the next command for them.

## Read first

Read, then cite what you actually opened:

- `BUSINESS.md`, `DOMAIN.md`, `ARCHITECTURE.md`
- every ADR in `docs/decisions/`
- `nestwise.config.json`, or the `nestwise` fence in `ARCHITECTURE.md`
- module docs and other Nestwise files that the question touches
- the code, when the files above do not already answer it (the module that owns the write, `main.ts`, the config module)

Say which of these are missing. Do not invent a business, a context, a tenant, or an ADR.

## When the question is about the model

Load [modeling-questions.md](modeling-questions.md) and [model.md](model.md) before you name `init`, `shape`, `plan`, or `decide`. You do not run the question loop in this command. The prompt you hand over tells that command to load those files, ask at most five questions a round for at most three rounds, and write unknowns into `DOMAIN.md` Open Questions with an assumed default. `model.md` says which file receives each result: vision and subdomains in `BUSINESS.md`, aggregates, values, the context map, and the glossary in `DOMAIN.md`, paths, `dependsOn`, and the `ddd` preset in `nestwise.config.json`. Full DDD effort goes only to the core. Do not invent a subdomain type, an aggregate, or a relationship in the chain.

If `BUSINESS.md` is missing, the first command in the chain is `init`, or `extract` when a NestJS app is already in the repo. Still produce the rest of the chain as far as the code allows, and mark what you could not ground.

## When the topic needs current facts

Docker, Swagger, queues, auth providers, library versions, and NestJS APIs go stale. When the question depends on them, search the web or the docs (Context7 when this agent has it) and fold what you found into the prompts. Cite the source next to the step that uses it. Do not paste a tutorial in place of the chain.

## Output

The main output is always an ordered chain of ready-to-paste lines:

```text
/nestwise <command> <full prompt>
```

Use whichever commands apply: `decide`, `plan`, `scaffold`, `harden`, `evolve`, `extract`, `document`, `check`, and the others in the skill table. Before you name a command, open its reference and confirm that file covers the step. `scaffold` covers every file an approved plan names, including a Dockerfile, compose file, CI workflow, health endpoint, config entry, and migration. `harden` covers a module and a deployment or runtime target such as the container setup. Do not name a command whose reference does not cover the step.

For each step, in this order:

1. The exact prompt, using this project's names, contexts, and constraints.
2. What that command produces or changes.
3. Why it comes in this position.
4. What to verify after it (a test, a file, or a checker rule id).

Then the pitfalls: what goes wrong if they skip a step, and which checker rules would fire (`cross-context-import`, `circular-dependency`, `fat-controller`, `repository-in-controller`, `missing-dto-validation`, `missing-validation-whitelist`, `client-tenant-id`, `missing-transaction`, `sql-injection`, `typeorm-synchronize`, `missing-auth-guard`, and the others). Model rules in [model-rules.md](model-rules.md) run only on contexts whose presets include `ddd`. [anti-slop.md](anti-slop.md) covers what the checker cannot see, including CQRS or a second process with no ADR.

Ask one or two clarifying questions only when the answer would change the chain (which context owns the write, or whether the business itself changed). Otherwise do not stall.

If the topic is outside every command, say that in one sentence, still give the closest chain (usually `plan`, plus `decide` when the default is being left), and name the gap. Do not use that fallback for a Dockerfile, a compose file, or any other artifact `scaffold` or `harden` already covers.

End by offering the first command. Do not run it.

## A choice that needs an ADR

CQRS, event sourcing, a second process, a different ORM, or anything `ARCHITECTURE.md` forbids is not approved here. Put `decide` first. If an accepted ADR already chose the other way, say so and point at that file. Use `evolve` when the business changed, not a quiet override.

## Worked example

Question: `/nestwise how to dockerize this project?`

References checked before naming commands: [plan.md](plan.md) names the files and does not write them, [scaffold.md](scaffold.md) writes a Dockerfile and compose file, [harden.md](harden.md) accepts the container setup, [document.md](document.md) refreshes `ARCHITECTURE.md`.

What was read: `BUSINESS.md` (ChairTime, multi-tenant shop booking, stage MVP), `ARCHITECTURE.md` (one NestJS process, TypeORM, PostgreSQL, contexts Shop and Booking, `SWAGGER_ENABLED` unset), `docs/decisions/0001-modular-monolith.md` (do not split Shop and Booking), `nestwise.config.json` (`Booking` may import `Shop`). Code: one `main.ts`, one database URL, and TypeORM already sets `migrationsRun: true`. Docker docs consulted for a multi-stage image and a non-root user (cite the Dockerfile reference you actually opened).

Chain:

1. `/nestwise plan Run ChairTime as one container next to PostgreSQL. Multi-stage image, non-root, secrets only from the environment. Keep migrationsRun: true. SWAGGER_ENABLED stays unset. Do not split Shop and Booking into separate processes.`
   - Produces a change plan: Dockerfile, `.dockerignore`, compose file, config for `DATABASE_URL`, and a health route. It does not add a second deployable, and it does not replace `migrationsRun`.
   - First, because the deploy shape is a change to the existing monolith. Splitting processes would contradict ADR 0001, so `decide` is not the next step unless the user rejects that ADR.
   - Verify the plan names one process, no `synchronize: true`, and no secret in the image. Rules: `typeorm-synchronize`, `hardcoded-secret`, `process-env-outside-config`.

2. `/nestwise scaffold Write the container files the plan names for ChairTime: Dockerfile, .dockerignore, and compose with one app service next to PostgreSQL. Multi-stage build, pinned base image, non-root user. .dockerignore excludes .env*. DATABASE_URL comes from the config module. Leave migrationsRun: true. SWAGGER_ENABLED stays unset. Do not add a second process for Shop or Booking.`
   - Writes those files, and a health route if the plan named one. This is the command that builds the plan.
   - After the plan, so the files match an approved shape.
   - Verify the image has no secret layer, the user is non-root, and `.dockerignore` lists `.env*`. Then `npx nestwise check`. Rules: `hardcoded-secret`, `process-env-outside-config`.

3. `/nestwise harden The container setup. Non-root user, no secrets in image layers or compose, enableShutdownHooks for SIGTERM, healthcheck, pinned tags, restart policy and a memory limit. migrationsRun stays true. Note the boot race if a second replica is ever added, and do not change it.`
   - Checks the runtime of the files scaffold wrote. It does not split the process.
   - After scaffold, because there is no container to harden before the files exist.
   - Verify `enableShutdownHooks`, the healthcheck, and that the migration note does not turn into a second migrator.

4. `/nestwise check`
   - Runs the AST rules on the tree after the TypeScript from scaffold and harden exists.
   - After those edits, and before the docs claim the image is done.
   - Exit 0. Any P0 or P1 is fixed first.

5. `/nestwise document Record the single container, the Postgres dependency, migrationsRun on boot, and that Shop and Booking stay in one process.`
   - Updates `ARCHITECTURE.md` so the next session does not invent a microservice.
   - Last, so the doc matches the files that were written.
   - Verify the Drift section stays empty of a second process.

Pitfall: a compose file that starts Shop and Booking as two services bypasses `mayImport` and ADR 0001. `cross-context-import` will not see a network call. That split needs `decide` first, and this command does not approve it.

Offer: run the `plan` prompt, or stop.
