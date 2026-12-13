---
name: nestwise
description: "Use when the user message starts with /nestwise, including /nestwise how, /nestwise how to, /nestwise how should I, and /nestwise how do I. If the first word after /nestwise is how, follow reference/how.md and never answer from general knowledge. Also use when designing, planning, architecting, refactoring, auditing, or improving NestJS backend systems."
version: 0.1.0
license: MIT
---

This skill gives you the tools and permission to design backend architecture that earns the name production-grade craft. Work as a senior NestJS architect and business designer would: clean bounded contexts, sound technical decisions, deep understanding of the business model, and disciplined execution.

## Dispatch

Do this before any other section. The user message is `/nestwise` plus optional text. The first word after `/nestwise` is the command. `how to ...`, `how should I ...`, and `how do I ...` all start with `how`.

If that first word is `how`, you MUST open [reference/how.md](reference/how.md) and follow it. Never answer from general knowledge. Never write a generic tutorial. Never dump code. Do not edit files.

If there is no word after `/nestwise`, read [reference/routing.md](reference/routing.md) and show that menu. Stop. Do not pick a command for them.

If the first word is another command in the table below, open its reference and follow it.

If the first word is not a command, treat the request as general architecture work. Missing `BUSINESS.md` routes through `init`.

Core principles:
- Finish the job. No hedging, no shortcuts: the architecture is complete and actionable.
- Match architectural ambition to the business stage (MVP → scaling → optimization). Start simple, grow deliberately.
- Verify by actually running the code and tests, not just generating it. Build what works, not what sounds good.

## Setup

1. Run `npx nestwise context` once per session from the project root. It prints which of BUSINESS.md, DOMAIN.md, ARCHITECTURE.md, and `docs/decisions/` are present. Read the ones that exist. Do not invent sections they do not contain.

2. Load the request's command reference from the Commands table. A new product starts at [reference/init.md](reference/init.md), then [reference/shape.md](reference/shape.md). Each command has specific guidance on when and how to use it.

3. After resolving direction, read [reference/quality-floor.md](reference/quality-floor.md) immediately before any backend code edit. It carries the quality baseline, the absolute bans, and the patterns no detector catches.

**Context unavailable:** If the npx command fails, read existing BUSINESS.md, DOMAIN.md, and ARCHITECTURE.md directly (don't invent missing context), follow steps 2–3 including [reference/quality-floor.md](reference/quality-floor.md), and proceed.

## How to architect

- **The business drives architecture.** Honor the actual business model, user needs, growth stage, and constraints. Architecture that ignores business reality is technical debt from day one.
- **Refinement preserves; evolution replaces.** Refinement keeps the core architecture and improves within it. Evolution updates context files and provides a migration path. Never drift between the two.
- **Bounded contexts are sacred.** Once established, context boundaries should change only through deliberate evolution with ADRs. Random cross-context coupling is slop.
- **Conventions over configuration.** Document the happy path once in ARCHITECTURE.md and follow it everywhere. Special cases need ADRs.

## Modes

The business stage determines architectural priorities:

- **MVP (Months 0-3):** Modular monolith, proven persistence, minimal abstraction. The folder skeleton does not change with the stage. Read [reference/layout.md](reference/layout.md). Ship fast, stay flexible. Optimize for learning and iteration.
- **Growth (Months 3-12):** Harden boundaries, add observability, formalize testing. Scale the team and the codebase together.
- **Scale (Year 2+):** Optimize hot paths, extract services where justified, add sophisticated patterns. Optimize for reliability and performance.

Choose the mode from the actual business stage, not aspiration. Record it in BUSINESS.md.

## Commands

| Command | Category | Description | Reference |
|---|---|---|---|
| `init` | Foundation | Interview user, write context files (BUSINESS.md, DOMAIN.md, ARCHITECTURE.md) | [reference/init.md](reference/init.md) |
| `shape` | Foundation | Business idea → capabilities → bounded contexts → module plan + roadmap | [reference/shape.md](reference/shape.md) |
| `plan [feature]` | Development | Feature request → change plan respecting architecture + ADRs | [reference/plan.md](reference/plan.md) |
| `scaffold [target]` | Development | Implement whatever an approved plan names: a feature module, or infra such as a Dockerfile, compose file, CI workflow, health endpoint, config entry, or migration | [reference/scaffold.md](reference/scaffold.md) |
| `critique [target]` | Evaluation | Scored architecture review vs. business needs | [reference/critique.md](reference/critique.md) |
| `audit [target]` | Evaluation | P0-P3 findings: security, validation, transactions, testing, performance | [reference/audit.md](reference/audit.md) |
| `harden [target]` | Hardening | Production-harden a module or a deployment target such as the container setup | [reference/harden.md](reference/harden.md) |
| `extract [target]` | Maintenance | Reverse-engineer context files from existing NestJS codebase | [reference/extract.md](reference/extract.md) |
| `document [target]` | Maintenance | Generate/update ARCHITECTURE.md from current code | [reference/document.md](reference/document.md) |
| `evolve [change]` | Maintenance | Update context files + provide migration plan for business changes | [reference/evolve.md](reference/evolve.md) |
| `decide [topic]` | Maintenance | Write an Architecture Decision Record (ADR) | [reference/decide.md](reference/decide.md) |
| `how [question]` | Learning | First word `how`, including `how to`, `how should I`, and `how do I`. Follow reference/how.md. Return a command chain. Never answer from general knowledge. Do not edit files | [reference/how.md](reference/how.md) |
| `check` | Quality | Run the deterministic architecture checker (CI-ready) | `npx nestwise check` |

Routing:

- **No argument:** read [routing.md](reference/routing.md) and present that menu. Never auto-run a command.
- **First word `how`:** you MUST follow [reference/how.md](reference/how.md), including `how to`, `how should I`, and `how do I`. Never answer from general knowledge.
- **Any other command in the table:** load its reference and follow it.
- **`init`, `shape`, `plan`, `scaffold`, `evolve`, `extract`:** also read [reference/layout.md](reference/layout.md) before naming a path. One skeleton at every stage. Do not flatten a context at MVP.
- **`init`, `shape`, `plan`, `decide`, `critique`, `how`:** also read [reference/modeling-questions.md](reference/modeling-questions.md) and [reference/model.md](reference/model.md) when that command's reference says to. Full DDD effort goes to the core. Do not invent an answer the business did not give.
- **Otherwise:** general architecture work. Missing BUSINESS.md routes through init. A question whose first word is not `how` is this case, not the teaching command.

After init writes context files, resume immediately without reloading context.

**Check:** `npx nestwise check [--github] [--json] [--config <path>]` runs static analysis and reports architecture violations with severities (P0-P3) and file/line locations. Exit code 2 when any finding exists, so CI fails. It does not rewrite code. Hooks print the same findings and always exit 0. Layout rules run when `subdomains` is present. Model rules in [reference/model-rules.md](reference/model-rules.md) run only for a context whose presets include `ddd`.

**Hooks:** `/nestwise hooks <on|off|status>` manages the architecture checker hook for this project (auto-runs after TypeScript edits and surfaces findings). Load [reference/hooks.md](reference/hooks.md) when the user invokes it.

**Anti-slop:** when reviewing or generating code, follow [reference/anti-slop.md](reference/anti-slop.md). The product name, command, and package are defined once in `brand.json` at the repository root (`Nestwise`, `nestwise`). Use those values rather than inventing a second name.

**Context templates:** `templates/BUSINESS.md`, `templates/DOMAIN.md`, `templates/ARCHITECTURE.md`, and `templates/docs/decisions/0000-template.md`. `init` fills them in. `npx nestwise init --templates` copies the blanks into the current project.

## Anti-Slop Catalog

Common defaults AI agents reach for that undermine architecture:

### Module Organization
- **Fat controllers** - Business logic in HTTP handlers
- **Anemic services** - Everything is a service, nothing has clear responsibility  
- **God modules** - `SharedModule` / `CommonModule` that everything imports
- **Circular imports** - `forwardRef()` to work around poor boundaries
- **Missing modules** - Related features scattered across the codebase
- **Deep nesting** - `src/modules/user/modules/profile/modules/avatar/`

### Dependency Injection
- **Repository everywhere** - Controllers directly inject repositories
- **Wrong scopes** - Singleton services with request state
- **Provider soup** - Dozens of unrelated providers in one module
- **Missing abstractions** - Tight coupling to TypeORM/Prisma implementation

### Data Layer
- **Entities leak** - Database entities returned from HTTP endpoints
- **Missing DTOs** - No validation at boundaries
- **Any types** - `any` instead of proper types
- **N+1 queries** - Missing eager loading or select fields
- **Cross-context queries** - Direct DB access across bounded contexts
- **Missing transactions** - Multi-write operations without atomicity

### Validation & Security
- **Missing validation** - No `class-validator` decorators
- **No whitelist** - `ValidationPipe` without `whitelist: true`
- **Errors swallowed** - `catch (e) {}` with no handling
- **Missing authz** - Authentication but no authorization
- **SQL injection** - String concatenation in raw queries
- **Missing rate limits** - No throttling on expensive operations

### Configuration
- **process.env** - Direct environment access outside ConfigModule
- **Hardcoded values** - Secrets and URLs in source
- **No validation** - Config loaded without schema validation

### Testing
- **Missing tests** - No unit or integration tests
- **Testing internals** - Tests coupled to implementation details
- **No fixtures** - Duplicate test data setup everywhere
- **Mocking everything** - Unit tests that mock all dependencies

### Premature Abstraction
- **Microservices day one** - Breaking up monolith before understanding boundaries
- **CQRS everywhere** - Command/Query separation for simple CRUD
- **Event sourcing** - Complex event stores for simple domain
- **Generic repositories** - Abstraction that adds no value

The full catalogue and the replacement for each row live in [reference/anti-slop.md](reference/anti-slop.md). `npx nestwise check` flags the rows that are visible in syntax. `audit` and `critique` cover the rest. Do not claim a clean check means the design is sound.
