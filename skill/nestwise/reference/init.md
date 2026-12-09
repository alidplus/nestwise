# Init

Capture durable product and architecture context that every agent reads before work.

## When to use

- Starting a new NestJS project
- Working with a team for the first time
- An existing project has no context files
- The user explicitly asks to initialize Nestwise

## Process

Interview the user to understand their business, then write three context files that become the long-term memory agents read before every session.

### Interview Questions

Ask these questions in a conversational flow, not as a form. Infer obvious answers from the codebase when available.

**Business Model:**
- What problem does this product solve, and for whom?
- How does the business make money? (B2B SaaS, B2C subscription, marketplace, usage-based, etc.)
- What's the current stage? (Pre-launch MVP, early customers, scaling, mature)
- Multi-tenant or single-tenant?

**Users & Scale:**
- Who are the primary users, and what do they need to accomplish?
- Current scale: requests/day, data volume, number of tenants/users?
- Expected growth over the next 12 months?

**Technical Constraints:**
- Persistence? Default is PostgreSQL with TypeORM. Choose Prisma or raw SQL only when TypeORM cannot meet a constraint, and record that in an ADR.
- Required integrations? (payment processors, auth providers, external APIs)
- Deployment target? (AWS, GCP, Azure, self-hosted, serverless)
- Compliance requirements? (GDPR, HIPAA, SOC2, PCI-DSS)

**Non-Goals:**
- What patterns should we explicitly avoid?
- What's out of scope for the foreseeable future?

### Output: Three Context Files

Write these files at the project root:

**1. BUSINESS.md** - The business model and domain

```markdown
# Business Context

## Product Purpose

[What problem this solves, for whom, and why they'd pay for it]

## Business Model

[Revenue model, pricing strategy, tenancy model]

## Users

[Primary user personas and their key jobs-to-be-done]

## Growth Stage

[MVP | Growth | Scale] - [Current metrics and 12-month targets]

## Value Streams

[The end-to-end flows that create business value, e.g., "New signup → verified tenant → first successful transaction → retained customer"]

## Constraints

[Technical, compliance, or business constraints that limit architectural choices]

## Non-Goals

[Explicitly out of scope to prevent scope creep]
```

**2. DOMAIN.md** - Domain model and ubiquitous language

```markdown
# Domain Model

## Bounded Contexts

[Map of bounded contexts with their responsibilities and relationships]

### [Context Name]
- **Responsibility:** [What this context owns]
- **Core Entities:** [Key aggregates and entities]
- **Domain Events:** [Events this context publishes]
- **Dependencies:** [Which contexts it depends on, and how]

[Repeat for each context]

## Context Map

[Diagram or description of how contexts relate: Shared Kernel, Customer/Supplier, Conformist, Anti-Corruption Layer, etc.]

## Ubiquitous Language

[Glossary of domain terms with precise definitions. These exact terms must appear in code.]

- **[Term]:** [Definition]
- **[Term]:** [Definition]

## Aggregates & Invariants

[Key aggregates and the business rules they enforce]

### [Aggregate Name]
- **Invariants:** [Rules that must always be true]
- **Domain Events:** [Events triggered by state changes]

## Domain Events

[Catalog of domain events that flow between contexts]

- **[EventName]:** [What happened, when it's published, who consumes it]
```

**3. ARCHITECTURE.md** - Technical architecture and conventions

```markdown
# Architecture

## Overview

[High-level architecture: modular monolith, microservices, hybrid]

## Module Map

[Directory structure and module responsibilities]

\`\`\`
src/
├── common/           # Shared utilities, never domain logic
├── config/           # Configuration module
├── [context-name]/   # Bounded context module
│   ├── [context].module.ts
│   ├── domain/       # Entities, value objects, domain services
│   ├── application/  # Use cases, DTOs, app services
│   ├── infrastructure/  # Repositories, external adapters
│   └── presentation/ # Controllers, GraphQL resolvers
└── ...
\`\`\`

## Layering Rules

[Dependency rules: what can depend on what]

1. **Presentation** depends on Application
2. **Application** depends on Domain
3. **Infrastructure** depends on Domain through a port (an injection token). A TypeScript interface alone is not a Nest provider.
4. **Domain** depends on nothing

Violations are technical debt.

## Module Conventions

**When to create a module:**
[Criteria for new modules vs. extending existing ones]

**Module structure:**
[Standard file organization within a module]

**Inter-module communication:**
In-process application service when `mayImport` allows it. A domain event only when the caller must commit even if the other context fails, recorded in an ADR.

## Persistence

**ORM:** TypeORM unless an ADR names Prisma or raw SQL, and why TypeORM was not enough.

**Repository Pattern:**
[Whether to use repositories, what they expose, where they live]

**Transactions:**
[How to handle multi-entity operations, transaction boundaries]

## Validation & DTOs

**At boundaries:**
- All HTTP inputs: `class-validator` + `class-transformer`
- `ValidationPipe` with `whitelist: true, forbidNonWhitelisted: true`

**Internal:**
[When internal methods need validation vs. trusting callers]

## Error Handling

**HTTP exceptions:**
[Standard exception types, when to use each]

**Domain errors:**
[Domain-specific exceptions vs. HTTP exceptions]

**Logging:**
[What to log, at what levels, PII handling]

## Authentication & Authorization

**Strategy:** [JWT, session, OAuth]

**Guards:** [Where auth checks happen, role-based or policy-based]

**Scopes:** [Request-scoped vs. singleton for auth services]

## Testing Strategy

**Pyramid:**
- **Unit tests:** Domain logic, pure functions (fast, isolated)
- **Integration tests:** Use cases with real DB (test containers)
- **E2E tests:** Critical paths through HTTP (expensive, few)

**Coverage targets:**
- Domain: 90%+
- Application: 80%+
- Overall: 70%+

## Cross-Cutting Concerns

**Logging:** [Library, structured logging format]

**Observability:** [Metrics, tracing strategy if any]

**Caching:** [When and what to cache, invalidation strategy]

**Queues:** [Message broker choice, when to use async processing]

## Decisions

See `docs/decisions/` for ADRs.
```

## After Writing

1. Confirm the files are written and readable
2. Tell the user: "Context files are ready. Future sessions will load these automatically. You can edit them directly or run `/nestwise evolve` to update them when the business changes."
3. Do NOT immediately run another command unless explicitly requested

## Quality Standards

- Be specific: avoid "depends on requirements" or "TBD"
- Prefer concrete defaults: pick TypeORM over "ORM TBD", pick modular monolith over "architecture TBD"
- Capture what's true now, not aspirational: if there are 10 users and no metrics, say that
- Record non-goals as clearly as goals
- Use the actual domain language, not generic terms

## Anti-Patterns

- **Generic Business Purpose:** "A platform that helps users do things" → Be specific about the problem and user
- **Missing Growth Stage:** Say "MVP with 0 customers" not "early stage"
- **Vague Constraints:** "Must scale" → "Must handle 10k req/min by Q3"
- **No Non-Goals:** Everything seems possible → Explicitly rule things out
- **Invented Domain Language:** Creating fancy terms for simple concepts → Use what the business actually calls things
