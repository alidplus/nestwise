# Quality Floor

The baseline quality standards for all NestJS code. Load this immediately before any code edit, including small refinements.

These are checks on the actual code, not intentions. Run them together and fix violations before calling the work done.

## Verification Checklist

Run these checks on the built code, not the plan:

### Module Organization

- **Single Responsibility:** Each module has one clear purpose aligned with a bounded context or technical concern
- **No God Modules:** No `SharedModule` or `CommonModule` that every module imports
- **Clear Boundaries:** Module dependencies form a DAG (no cycles except via events)
- **Feature Modules:** Related domain logic grouped in feature modules, not scattered across `src/`

Verify: Check the module's `imports` array. If it imports more than 5 other feature modules, it's probably too coupled.

### Dependency Injection

- **Controllers Don't Inject Repositories:** Controllers call application services, never repositories directly
- **Correct Scopes:** Singleton by default; request-scoped only when holding request-specific state
- **Minimal Providers:** Each module exports only what other modules consume; implementation details stay private
- **Ports use tokens:** TypeScript interfaces are erased and cannot be injected. Bind an external dependency to a token (`@Inject(PAYMENT_GATEWAY)`) and implement it in infrastructure. Inject concrete classes for in-process application services.

Verify: Search for `repository` in controller files. Zero occurrences is correct.

### Data Layer

- **DTOs at Boundaries:** HTTP requests and responses use DTOs, never entities
- **Validation Present:** All DTOs have `class-validator` decorators
- **Whitelist Enabled:** `ValidationPipe` configured with `whitelist: true, forbidNonWhitelisted: true`
- **No `any` Types:** Every parameter, return type, and variable is typed (except third-party library gaps)
- **Transactions:** Multi-write operations wrapped in transactions
- **N+1 Avoided:** Relations eager-loaded or selected explicitly, never lazy-loaded in loops

Verify: Run the code with a payload containing extra fields. If extras reach business logic, validation is broken.

### Error Handling

- **Never Swallow Errors:** Every `catch` block either rethrows, logs and rethrows, or throws a domain exception
- **Appropriate HTTP Status:** Use semantic status codes (400 vs. 404 vs. 422 vs. 500)
- **Sanitized Messages:** Error messages to clients never expose stack traces, SQL, or internal paths
- **Logged Context:** Errors logged with request ID, user ID (if any), and relevant business IDs

Verify: Search for empty catch blocks `catch (e) {}` or `catch (error) {}` with no body. Zero is correct.

### Security

- **No process.env Outside ConfigModule:** All env access through `ConfigService`, validated on startup
- **Parameterized Queries:** No raw SQL with string concatenation or template interpolation, including `.where(\`...\`)`
- **Schema via migrations:** `synchronize: false`. TypeORM must not alter production tables on boot.
- **Tenant from the actor:** `tenantId` comes from the authenticated membership, never from the body, query, or a client-chosen route param.
- **Authentication on Non-Public Routes:** Guards on every controller/route except explicitly public ones
- **Authorization Checks:** Permission checks in guards or service layer, never in controllers
- **Rate Limiting:** Expensive operations have throttling (`@Throttle()`)
- **Input Sanitization:** DTOs validate type, format, and range; never trust client data

Verify: Search for `process.env.` outside `config/` directory. Zero occurrences is correct.

### Testing

- **Unit Tests for Domain:** Every domain service and use case has unit tests
- **Integration Tests for Persistence:** Repositories tested against real DB (test containers)
- **E2E for Critical Paths:** Happy path and primary error cases covered end-to-end
- **No Implementation Testing:** Tests assert behavior (outputs given inputs), not internal calls

Verify: Run test coverage. Domain services should be >90%, overall >70%.

### Code Organization

- **Consistent Naming:** `*.service.ts` for services, `*.controller.ts` for controllers, `*.entity.ts` for entities
- **Layered Structure:** Domain, application, infrastructure, presentation folders when complexity warrants
- **Co-located Tests:** `*.spec.ts` files next to what they test
- **No module barrels:** Do not add `index.ts` files that re-export modules or services. They hide cycles and slow compilation. A context's public API is the `exports` array of its module.

Verify: Check file names. Inconsistent extensions or random names indicate organizational drift.

## Refusals

These patterns are always wrong. No business requirement justifies them. If you wrote one, delete and rewrite:

### Architectural

- **Business Logic in Controllers:** Controllers are thin adapters that call application services. HTTP concerns stay in controllers; everything else moves to services
- **Cross-Context Direct DB Access:** One bounded context querying another context's tables directly. Use events or service calls
- **Circular Module Dependencies Fixed with `forwardRef`:** Restructure the modules instead
- **Global State:** Singleton services with mutable shared state (use request scope or immutable patterns)

### Data

- **Entities as DTOs:** Returning `@Entity()` classes from HTTP endpoints
- **Missing DTO Validation:** DTOs without `@IsString()`, `@IsEmail()`, etc.
- **Any Types in Business Logic:** Using `any` instead of defining proper types
- **Lazy Loading in Loops:** `Promise.all(items.map(item => item.relations))` instead of one eager load

### Security

- **Hardcoded Secrets:** API keys, passwords, or tokens in source code
- **SQL Injection:** `` `SELECT * FROM users WHERE id = ${id}` `` instead of parameterized queries
- **Missing Authz:** Checking if the user is authenticated but not if they own the resource
- **Trusting Client Data:** Using client-sent IDs for permissions without verification

### Error Handling

- **Swallowed Errors:** `catch (e) {}` or `catch (e) { console.log(e) }`
- **Overly Generic Catch:** `catch (error) { throw new InternalServerErrorException() }` hiding the real problem
- **Stack Traces to Clients:** Sending `error.stack` or error objects in HTTP responses

### Testing

- **No Tests:** Code ships without any test coverage
- **Testing Private Methods:** Tests that call non-exported functions or mock everything
- **Non-Deterministic Tests:** Tests that fail randomly or depend on execution order

## Conventions

Follow these defaults unless ARCHITECTURE.md says otherwise:

### Layout by stage

MVP, as recorded in BUSINESS.md: one folder per bounded context. A controller, an application service, a repository, an ORM entity, and DTOs are enough. Do not create empty `domain/`, `application/`, `infrastructure/`, and `presentation/` trees for a context with one use case.

Growth and Scale: use the layers below once a context has more than one use case or a real port (payments, mail). The dependency rule does not change with the folder names.

### File Structure

```
src/[context]/
├── [context].module.ts       # Module definition
├── domain/                   # Entities, domain services, value objects
│   ├── [entity].entity.ts
│   ├── [entity].service.ts   # Domain logic
│   └── events/
│       └── [event].event.ts
├── application/              # Use cases, DTOs
│   ├── [usecase].service.ts  # Application service
│   ├── dto/
│   │   ├── [request].dto.ts
│   │   └── [response].dto.ts
├── infrastructure/           # Persistence, external adapters
│   └── [entity].repository.ts
└── presentation/             # Controllers, resolvers
    └── [context].controller.ts
```

### Dependency Rules

```
Presentation → Application → Domain ← Infrastructure
```

No other arrows. Infrastructure implements domain ports (injection tokens). Domain does not import infrastructure. A TypeScript interface is not a provider.

### Module Exports

```typescript
@Module({
  imports: [TypeOrmModule.forFeature([Entity]), ConfigModule],
  providers: [DomainService, ApplicationService, Repository],
  controllers: [Controller],
  exports: [ApplicationService], // Only application services, never repositories
})
export class FeatureModule {}
```

### Validation Pipe

```typescript
// main.ts
app.useGlobalPipes(
  new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  }),
);
```

## When to Break Rules

Document exceptions as ADRs in `docs/decisions/`. Valid reasons:

- Performance: Profiled bottleneck requires optimization that breaks convention
- Third-party Integration: Library forces a pattern (document the boundary)
- Regulatory: Compliance needs override defaults (document the requirement)

Invalid reasons:

- "It's faster to write" - Technical debt is expensive
- "We'll fix it later" - Later never comes
- "It works" - Working wrong is worse than not working
