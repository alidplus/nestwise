# Shape

Plan architecture before writing code. Take a business idea or feature request and produce a phased implementation plan with bounded contexts, NestJS modules, and a roadmap from MVP to scale.

## When to use

- Starting a new feature with unclear boundaries
- Major new capability that might need its own bounded context
- Product pivot or significant business model change
- Before writing code when the design space is large

## Load

Load [modeling-questions.md](modeling-questions.md) when the capability's subdomain, glossary, or context-map relationship is still open. Ask only those questions, inside the five-per-round and three-round limits. Load [model.md](model.md) before you name a context, an aggregate, or a relationship.

Must produce the shape below, plus the `BUSINESS.md`, `DOMAIN.md`, and `nestwise.config.json` edits the new capability requires: subdomain row and type, glossary code name, aggregate card with invariant ids, context-map row, and `dependsOn`. Unknowns go to Open Questions with an assumed default. Do not write code in this command. Do not invent a type or a rule.

## Process

### 1. Understand the Business Request

Extract or confirm:
- What business capability is this enabling?
- What value stream does it belong to?
- Who uses it, and what's their job-to-be-done?
- What's the complexity vs. value? (High value, low complexity → build; low value, high complexity → defer)

Check BUSINESS.md for strategic fit. If this doesn't map to a known value stream, challenge whether it should be built.

### 2. Map to Capabilities

Break the request into capabilities (what the system must do):

**Example:** "Multi-tenant billing"
- Accept subscription sign-ups
- Track usage per tenant
- Generate invoices monthly
- Handle payment failures
- Provide usage dashboards

Capabilities are technology-agnostic. Focus on what, not how.

### 3. Identify Bounded Contexts

Group capabilities into bounded contexts:

**Questions:**
- Do these capabilities share a cohesive domain model?
- Do they change together for the same business reasons?
- Could they have different scaling, security, or data residence needs?

**Example contexts:**
- **Billing:** Subscriptions, invoices, payment processing
- **Metering:** Usage tracking, quota enforcement
- **Reporting:** Analytics, dashboards (may be separate if read-heavy)

Check DOMAIN.md. If this maps to existing contexts, explain the fit. If it needs a new context, name its subdomain and type (`core`, `supporting`, or `generic`) and justify why. A new word gets a glossary row with a code name. A new consistency boundary gets an aggregate card with invariant ids. Which subdomain is core, and whether two contexts share a kernel, are this project's decisions.

### 4. Plan NestJS Modules

Read [layout.md](layout.md) and design each context on that skeleton. A context is `src/<subdomain>/<context>/`, nested even when the subdomain has only one context. One Nest module at the context root. The subdomain folder is not a module. One folder per aggregate and per use case. The ORM entity is only under `infrastructure/persistence/`.

Do not add a command bus, a query bus, or a second read store. That is CQRS, and it is not the default. Reads that do not need the aggregate live in `application/queries/`, which is not CQRS.

**Decision criteria:**
- **Modular monolith:** Shared DB, in-process calls, deploy together
- **Separate microservice:** Different scaling needs, organizational boundaries, or data residence requirements

Default to modular monolith. Microservices need a business justification, not a technical preference.

### 5. Define Integration Points

Default to an in-process call through the other context's `public-api.ts`. Record it as `dependsOn` with the relationship this project chose (`customer-supplier` when one side supplies the other and they do not share a model). `mayImport` still works. Do it only when this use case cannot commit without the answer. A port and adapter is a decision for this project, recorded as an ADR, not the default inside one monolith.

Use a domain event when the other context should react and this use case must still commit if that reaction fails. Do not add `@nestjs/cqrs`, an event bus, or a broker until that is true, and write the ADR first.

HTTP or gRPC only after an ADR has split the process.

```typescript
@Injectable()
export class OpenEngagementService {
  constructor(
    private readonly memberships: MembershipService,
    private readonly engagements: EngagementRepository,
  ) {}

  async open(actor: Actor, command: OpenEngagementDto): Promise<EngagementResponseDto> {
    this.memberships.assertCanWrite(actor);
    const opened = await this.engagements.insert(actor.tenantId, command.name);
    return { id: opened.id, name: opened.name };
  }
}
```

### 6. Create Phased Roadmap

Break the implementation into phases that deliver value early:

**Phase 1: MVP**
- One value stream, happy path plus the failures that lose money or data
- Validation pipe, DTO decorators, and tenant checks from the first endpoint
- Goal: Prove the value without teaching the next agent a sloppy shape

**Phase 2: Hardening (Weeks 3-4)**
- Error handling
- Validation
- Tests
- Edge cases

**Phase 3: Scale (Month 2+)**
- Performance optimization
- Caching
- Async processing
- Advanced features

Each phase should be shippable. No "build everything then integrate."

### 7. List ADRs Needed

Identify decisions that need documentation:

- Modular monolith vs. microservices for this context
- Chosen payment gateway and why
- Event-driven vs. direct calls for integration
- Synchronous vs. asynchronous billing
- Subscription data retention policy

Write these as ADRs with `/nestwise decide <topic>`.

## Output Format

Present the shape as:

```markdown
## Business Capability: [Name]

**Value Stream:** [Which value stream this supports]
**Strategic Fit:** [Why we're building this now]

## Capabilities

1. [Capability 1]
2. [Capability 2]
...

## Bounded Contexts

### [Context Name]
- **Subdomain:** [name] ([core | supporting | generic])
- **Responsibility:** [What this context owns]
- **Aggregates:** [Cards: root and invariant ids]
- **Integration:** [Context-map relationship, or an in-process call through public-api.ts]

## Module Plan

[Directory structure and key files]

## Phased Roadmap

### Phase 1: MVP
- **Goal:** [What value this proves]
- **Scope:** [Minimal features]
- **Out:** [Explicitly not in phase 1]

### Phase 2: Hardening
...

### Phase 3: Scale
...

## Technical Decisions Needed

- [ ] ADR: [Decision 1]
- [ ] ADR: [Decision 2]

## Risks

- **[Risk]:** [Mitigation]
```

## After Shaping

1. Ask: "Should I proceed with Phase 1 implementation, or do you want to adjust the plan?"
2. If proceeding, offer to run `/nestwise plan [phase-1-feature]` for detailed task breakdown
3. If not proceeding, save the shape in `docs/shapes/[feature-name].md` for future reference

## Quality Standards

- **Be opinionated:** Pick a default architecture and justify alternatives, don't list options
- **Phase 1 must be small:** If MVP is more than 2 weeks, break it down further
- **Integration is first-class:** How contexts communicate is as important as what they do
- **Business value is explicit:** Every phase should answer "why would a customer care?"

## Anti-Patterns

- **Big Design Up Front:** Detailed designs for phases 2-3 before phase 1 is validated
- **Missing Business Justification:** Technical decisions without business context
- **Microservices by Default:** Splitting into services without operational justification
- **Generic Layering:** Applying DDD patterns without understanding the domain
- **Skipping MVP:** Trying to build the production-scale version first
