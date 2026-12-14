# Nestwise

Nestwise turns a business idea into a NestJS architecture, then leaves that plan in the repo so later coding agents follow it. Context files hold the business, the domain, and the module rules. A context that turns on the `specs` preset also keeps one living spec per feature, and the checker reads those files. A deterministic checker blocks the usual slop. The default shape is a modular monolith on NestJS 11 with TypeORM, and CQRS or microservices only with an ADR.

**Documentation: [https://alidplus.github.io/nestwise/](https://alidplus.github.io/nestwise/)**

## Install

In the NestJS app the agent will edit:

```bash
npx nestwise install
```

That copies the skill for the tools it finds (Cursor, Claude Code, Codex, Copilot, Gemini CLI, OpenCode, Grok Build) and wires a hook that prints findings without failing the edit. Other install paths: [skills.sh, the Claude plugin, and a paste-in prompt](https://alidplus.github.io/nestwise/install.html).

Until this package is on npm, clone the repo, run `npm install` and `npm run build`, then `node checker/dist/cli.js`.

## Quick start

```bash
npx nestwise init --templates
npx nestwise check
```

Then, in the agent, `/nestwise shape` fills the business into bounded contexts. The worked result is [Atelier](https://alidplus.github.io/nestwise/example.html), a multi-tenant B2B app under `examples/atelier` that passes `nestwise check`.

## Commands

| Command | Does |
|---|---|
| `/nestwise` | Show the menu and stop. Does not pick a command for you. |
| `/nestwise init` | Interview, including the model questions, then write the context files, `nestwise.config.json` v2, and `src/<subdomain>/<context>`. Core contexts get the `ddd` and `specs` presets. |
| `/nestwise shape` | A business idea or fuzzy feature becomes capabilities, bounded contexts, modules, and a phased roadmap. Asks the subdomain, glossary, and relationship questions that are still open. |
| `/nestwise plan` | A feature that already has a home becomes a change plan. Names the aggregate, the invariant, and whether the other context must answer now. No code in this command. |
| `/nestwise scaffold` | Build whatever an approved plan names: a module, or infra such as a Dockerfile, compose file, CI workflow, or health endpoint. |
| `/nestwise decide` | Write an ADR for a real choice, including a per-project model decision. Prefer the simpler tool unless a constraint says otherwise. |
| `/nestwise critique` | Score the architecture against the business, including whether the core model is actually there. Does not rewrite code. |
| `/nestwise audit` | P0–P3 technical findings. A superset of the checker. |
| `/nestwise harden` | Production-harden a module or a deployment target such as the container setup. Not a redesign. |
| `/nestwise evolve` | A business change becomes updated context files and a migration plan. |
| `/nestwise extract` | Reverse-engineer the three context files from an existing NestJS repo. |
| `/nestwise document` | Refresh `ARCHITECTURE.md` from the current modules. |
| `/nestwise how` | Read this project's files, then return a chain of pasteable `/nestwise` commands. A modeling question names the command that runs the question loop. Does not edit files or answer from general knowledge. |
| `/nestwise check` | Same as `npx nestwise check`. AST rules, plus `spec-status` and `spec-criterion-id` when a context lists the `specs` preset. Exit 2 when CI should fail. |
| `/nestwise hooks` | `on`, `off`, or `status`. Findings after edits. The hook exits 0. |
| `npx nestwise install` | Copy the skill into the tools it finds and wire hooks. |
| `npx nestwise update` | Re-copy the skill into tools that already have it. Does not refresh hooks. |
| `npx nestwise init --templates` | Copy the blank context files. The interview still happens in `/nestwise init`. |

Only the first word after `/nestwise` is the command. `how` is one of those words, so `/nestwise how to dockerize this project?`, `/nestwise how should I ...`, and `/nestwise how do I ...` are all the teaching command, not free text. After `hooks`, `on`, `off`, and `status` are reserved. Every other word is free text for that command. If the first word is not a command, the agent treats the request as general architecture work and routes through `init` when `BUSINESS.md` is missing.

The examples below are one product: a multi-tenant app where shops book barbers, services, and deposits, and two clients cannot hold the same barber at once. Checker flags, hooks, and the CLI are on the [Commands](https://alidplus.github.io/nestwise/commands.html) page.

### init

Interviews for the business, then asks the model questions: one real case, what would never be bought, the rules that cost money, concurrency, and the words people use. At most five of those questions a round, for at most three rounds. It writes `BUSINESS.md`, `DOMAIN.md`, `ARCHITECTURE.md`, and `nestwise.config.json` with subdomains, nested `src/<subdomain>/<context>` paths, `dependsOn`, and `"presets": ["ddd", "specs"]` on core contexts only. Each of those contexts gets a `specPrefix`. The `specs` block sets the folder (`specs/` inside the context, unless `specs.path` points at a docs mirror), the watched layers, and `staleAfterCommits`. `specs` does not require `ddd`. Init does not write spec files. Unknowns go in `DOMAIN.md` Open Questions with an assumed default. It creates the context folders (`<context>.module.ts` and `public-api.ts`) and `npx nestwise check` must pass.

```
/nestwise init
```

### shape

Takes a business idea or a fuzzy feature and writes capabilities, bounded contexts, a module plan, and a roadmap from MVP to scale. It loads the modeling questions for the subdomain, the glossary, and the relationship, and it records those in `BUSINESS.md`, `DOMAIN.md`, and `nestwise.config.json`. It asks before any code. The default is a modular monolith on one domain-first skeleton. Reads may live in `application/queries`. A command bus or a second store is CQRS, and it is not the default. Full DDD effort goes to the core subdomain.

```
/nestwise shape
Multi-tenant booking for independent barbershops. A shop has barbers and services. A client books a slot and pays a deposit. Two clients must not hold the same barber at the same time.
```

```
/nestwise shape
Add a walk-in queue for shops that already take appointments.
```

```
/nestwise shape
Shops want to sell gift cards that any barber in that shop can redeem.
```

### plan

Turns a feature that already has an owning context into a change plan: which aggregate owns the write, which invariant it touches, whether another context must answer before commit, the files to add or edit, the transaction, the tests, and whether an ADR is required. An unknown rule stays an Open Question with an assumed default. It stops and asks before scaffolding.

```
/nestwise plan
Let a client reschedule a booking inside the same shop without losing the deposit.
```

```
/nestwise plan
Record a no-show and keep the deposit when the client misses the slot.
```

```
/nestwise plan
A barber marks the service complete and the booking closes.
```

### scaffold

Builds whatever an approved plan (or an obvious small addition) names. For a feature, that is the module, domain type, application service, request and response DTOs, repository, controller, and a unit test that fails when the invariant is removed. For infra, that is the Dockerfile, `.dockerignore`, compose file, CI workflow, health endpoint, config entry, or migration the plan listed. Then it runs `npx nestwise check` and fixes P0 and P1. It does not introduce Prisma, CQRS, or a second process.

```
/nestwise scaffold
Booking in the bookings context. A barber cannot have two bookings that overlap.
```

```
/nestwise scaffold
Deposit on a booking. Copy the amount from the service price at the time of booking.
```

```
/nestwise scaffold
The container plan: Dockerfile, .dockerignore, and compose for one NestJS process next to PostgreSQL. Pinned base image, non-root, no secrets in the image.
```

### decide

Writes `docs/decisions/NNNN-title.md`: the force that requires a choice, the decision, and the consequences. A per-project model choice (shared kernel, where a generic subdomain lives, a port versus `public-api.ts`, the aggregate boundary) is asked once and recorded in the ADR and the config. TypeORM over Prisma, a modular monolith over a service, and CRUD over CQRS, unless a real constraint says otherwise.

```
/nestwise decide
CQRS for the shop calendar only. The day view is a read model. Writes stay on Booking.
```

```
/nestwise decide
JWT access tokens versus server-side sessions for shop staff.
```

```
/nestwise decide
Prisma instead of TypeORM for the booking service.
```

### critique

Scores the architecture against the business, nine dimensions from 0 to 5, then a score out of 100. The Model dimension asks whether the context map, the language, and the core are real. It names what to keep, at most three changes, and what not to build yet. It does not rewrite code.

```
/nestwise critique
```

```
/nestwise critique bookings
```

```
/nestwise critique
Does the module map still match shops that take deposits and sell gift cards?
```

### audit

A P0–P3 review of security, validation, transactions, tenancy, and tests. It includes defects the checker cannot see, such as an authorization check that forgot the shop.

```
/nestwise audit
```

```
/nestwise audit src/bookings
```

```
/nestwise audit
The deposit webhook and the booking overlap check.
```

### harden

Walks one write from the HTTP boundary to the database and adds the missing validation, authorization, idempotency, transaction, rate limit, and error mapping. A deployment target such as the container setup gets the runtime checklist instead: non-root, no secrets in the image or compose file, graceful shutdown, healthcheck, pinned tags, and the migration-on-boot race. It stays inside the current design.

```
/nestwise harden src/bookings
```

```
/nestwise harden
The deposit capture webhook. Clients retry it.
```

```
/nestwise harden
The container setup. Non-root, healthcheck, and shutdown on SIGTERM.
```

### evolve

Updates the context files for a business change and writes the migration plan before any code. A new service, a new database, or CQRS goes through `decide`.

```
/nestwise evolve
Deposits move from a flat fee to 20% of the service price.
```

```
/nestwise evolve
Shops can charge in more than one currency.
```

```
/nestwise evolve
We are leaving MVP. Several shops are live and the calendar is the hot path.
```

### extract

Reads an existing NestJS repo and drafts `BUSINESS.md`, `DOMAIN.md`, and `ARCHITECTURE.md` from the code, including a drift section. Use this instead of `init` when the app already exists and the code is the source of truth.

```
/nestwise extract
```

```
/nestwise extract src
```

```
/nestwise extract
This repo already has NestJS modules for shops and bookings and no BUSINESS.md.
```

### document

Refreshes `ARCHITECTURE.md` and the allowed-import config from the current modules so the next session is not following a stale map. It does not invent a business model and it does not refactor.

```
/nestwise document
```

```
/nestwise document src/bookings
```

```
/nestwise document
The module map is stale after the gift-card context landed.
```

### how

The first word is `how`, including `how to`, `how should I`, and `how do I`. It reads this project's context files, ADRs, and the code the question touches, and when the topic needs current facts (Docker, Swagger, a library) it looks them up. When the question is about the model, it loads the modeling questions and the model playbook, then names `init`, `shape`, `plan`, or `decide` and tells that command to run the question loop. It does not ask the loop itself. Before it names a command, it checks that command's reference covers the step. The output is an ordered chain of pasteable `/nestwise <command> <full prompt>` lines, each with what it changes, why it is in that position, and what to verify. A Dockerfile the plan names is a `scaffold` step, then `harden` on the container. It does not edit files, dump code, or answer from general knowledge. If the topic needs an ADR, `decide` is first. It names a gap only when no command covers the topic.

```
/nestwise how to dockerize this project?
```

```
/nestwise how should I ask nestwise to add swagger for the booking API?
```

```
/nestwise how do I add CQRS to bookings?
```

Context files and their fields: [Context](https://alidplus.github.io/nestwise/context.html).
Each checker rule: [Checker](https://alidplus.github.io/nestwise/checker.html).
Hooks, CI, defaults, and the repo layout: [Hooks](https://alidplus.github.io/nestwise/hooks.html), [CI](https://alidplus.github.io/nestwise/ci.html), [Defaults](https://alidplus.github.io/nestwise/philosophy.html), [Project](https://alidplus.github.io/nestwise/project.html).
Troubleshooting: [FAQ](https://alidplus.github.io/nestwise/faq.html).

## License

MIT. See [LICENSE](LICENSE).
