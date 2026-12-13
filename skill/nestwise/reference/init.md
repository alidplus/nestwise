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

### Output: three context files

Read [layout.md](layout.md) before you write a path. Then fill the package templates. Do not keep a second copy of those outlines in this file, and do not invent sections the templates do not have.

- [templates/BUSINESS.md](../../../templates/BUSINESS.md)
- [templates/DOMAIN.md](../../../templates/DOMAIN.md)
- [templates/ARCHITECTURE.md](../../../templates/ARCHITECTURE.md)

The same files are what `npx nestwise init --templates` copies. Write them at the project root, filled with this project's answers. The Layout section follows layout.md: one skeleton, a folder only when it has a file, every context nested inside its subdomain. Fill that tree from the Subdomains table.

Fill every section the templates now have:

- Domain Vision Statement, in the business's words, about a page at most.
- Subdomains table. Type is `core`, `supporting`, or `generic`. Which area is core is this project's decision. The suggested default is one core subdomain. Do not assign identity, notifications, or files to a type until the project says so.
- Each context names its subdomain. Each aggregate is a card: root, members, invariant ids, transaction scope, creation, repository for the root only.
- Value objects when the project has them. A number is not money.
- Context map table with a named relationship: `customer-supplier`, `conformist`, `anticorruption-layer`, `shared-kernel`, `separate-ways`, or `open-host`.
- Glossary rows with a code name and forbidden synonyms.
- Open Questions for anything still unknown, with the assumed default. Do not write that default as a fact in the other sections.

Also fill `nestwise.config.json` from [templates/nestwise.config.json](../../../templates/nestwise.config.json). `contexts.<name>.path` is `src/<subdomain>/<context>`. A context in a core subdomain gets `"presets": ["ddd"]`. A supporting or generic context omits that preset unless an ADR turns it on. Record a dependency as `dependsOn: [{ "context", "relationship" }]`. `mayImport` still works. `separate-ways` allows no import.

Shared kernel, where a generic subdomain lives, and a port versus a direct `public-api.ts` call are decisions for this project. Ask when the interview or the code has not already answered, and record each answer as an ADR. Do not assume a shared kernel. Add `layout.sharedKernel` only after that ADR.

Write one accepted ADR, at the next free number under `docs/decisions/`, that this project follows layout.md. Use [templates/docs/decisions/0000-template.md](../../../templates/docs/decisions/0000-template.md). Leaving the layout later is `decide`.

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
