# Anti-slop catalogue

Defaults agents reach for when they have no architecture to follow. Each one has a replacement. The checker flags the ones that are visible in syntax; the rest are review rules for `audit` and `critique`.

## Module shape

| Slop | Why it hurts | Instead |
|---|---|---|
| Fat controller | HTTP and business rules change for different reasons, and the rules become untestable without HTTP. | Controller calls one application service method. |
| Anemic "everything is a service" | A `UserService` with 40 methods hides which aggregate owns which invariant. | One use-case service or one method per write, invariants on the domain type. |
| God `SharedModule` / `CommonModule` | Every feature imports it, so it imports every feature. | Shared kernel is tiny and domain-free: ids, clocks, the tenant decorator. Feature modules import what they use. |
| `forwardRef()` cycle | The boundary is fictional. | Split the shared type into the context that owns it, or publish an event. |
| Deep `modules/modules/modules` folders | Nesting is not modularity. | One folder per bounded context. |
| Premature microservice | You pay for a network boundary before you know the domain boundary. | Modular monolith. Extract a process only with an ADR. |
| CQRS or event sourcing by default | Two models to keep in sync for a CRUD workflow. | A transaction and a normal service. Add CQRS when reads and writes have diverged, and record the ADR. |

## Dependencies

| Slop | Why it hurts | Instead |
|---|---|---|
| Controller injects a repository | The presentation layer owns persistence. | Controller injects the application service. The repository is a provider of that module and is not exported. |
| `@Global()` feature module | Dependencies disappear from `imports`. | Import the module. `@Global()` is for config. |
| Request data in a singleton | One tenant's state leaks to the next request. | Pass the tenant id as an argument. Request scope only for the request context holder. |
| Concrete payment SDK in the domain | The domain cannot be tested or replaced. | A port in the domain or application layer, an adapter in infrastructure. |

## Data

| Slop | Why it hurts | Instead |
|---|---|---|
| ORM entity as the response | Clients bind to columns, and hidden fields leak. | A response DTO. Map it in the application layer. |
| `@Body()` typed as the entity | Mass assignment of columns the client should not send. | A request DTO with validation decorators. |
| DTO without `class-validator` | The pipe has nothing to enforce. | Decorators on every field. |
| `ValidationPipe` without `whitelist` | Extra properties survive validation. | `whitelist: true`, `forbidNonWhitelisted: true`, `transform: true`. |
| `any` in business logic | The compiler stops helping at the boundary that matters. | A named type. `unknown` at a trust boundary, then narrow it. |
| Multi-write without a transaction | Half the use case persists. | One `transaction` callback. |
| N+1 in a loop | Latency grows with the collection. | One query with a join or `IN`. |
| Cross-context SQL or repository | The other context's invariants are bypassed. | Its application service, or an event. |
| Generic `BaseRepository<T>` | An abstraction with one implementation and a leaky type. | A repository per aggregate, with the methods the use cases need. |
| `synchronize: true` | TypeORM alters tables on boot, including drops. | `synchronize: false` and a migration. |
| `tenantId` on the request body | Any caller can name another tenant. | Tenant id from the authenticated membership. |

## Safety

| Slop | Why it hurts | Instead |
|---|---|---|
| `catch (e) {}` | The failure looks like success. | Rethrow, map to a domain error, or record a retry. Log with the Nest logger. |
| `process.env` outside config | Missing env is discovered in production, per call site. | `ConfigModule` with a schema, injected `ConfigService`. |
| SQL string concatenation | Injection. | Query builder parameters or a prepared statement. |
| Hardcoded keys | They will be committed. | Env via config. |
| Authn without authz | Any logged-in tenant can read another tenant's rows. | Guard plus a tenant predicate on the query. |
| Trusting `tenantId` from the body | The client picks the tenant. | Tenant id from the authenticated membership. |
| No throttle on signup, login, or paid APIs | A script spends your quota. | `@Throttle()` or the project's rate-limit guard. |

## Tests

| Slop | Why it hurts | Instead |
|---|---|---|
| No test on the invariant | The next agent "simplifies" it away. | One unit test that would fail if the rule disappeared. |
| Mocking the unit under test | The test cannot fail for a real reason. | Test the domain with plain inputs. Integration-test the repository against a database when persistence is the risk. |
| E2E for every method | The suite becomes a reason to skip tests. | E2E on the critical value stream only. |
