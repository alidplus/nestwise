# Audit

Technical quality assessment with prioritized findings (P0-P3). Like a code review from a senior architect focused on correctness, security, and maintainability.

## When to use

- Before shipping to production
- After major refactoring
- Regular quality checkpoints (weekly/sprint)
- When technical debt feels high
- Requested by team lead or in PR review

## Audit Dimensions

### 1. Security (P0 = Blocking)

**What to check:**
- Authentication & authorization implementation
- Input validation and sanitization
- SQL injection, XSS, CSRF vulnerabilities
- Secrets management (no hardcoded keys, proper ConfigModule usage)
- Rate limiting on expensive operations
- CORS configuration
- Dependency vulnerabilities (`npm audit`)

**Output format:**
```
[P0] SECURITY: SQL Injection in UserRepository.findByName
  File: src/users/infrastructure/user.repository.ts:45
  Issue: Raw SQL with string interpolation
  Fix: Use parameterized queries with TypeORM QueryBuilder
  ```ts
  // Current (vulnerable):
  await this.repo.query(`SELECT * FROM users WHERE name = '${name}'`);
  
  // Fixed:
  await this.repo.createQueryBuilder('user')
    .where('user.name = :name', { name })
    .getOne();
  ```
```

### 2. Data Integrity (P0-P1)

**What to check:**
- Transaction boundaries (multi-entity writes)
- Constraint enforcement (database level)
- Validation completeness (DTOs have proper decorators)
- Validation pipe configuration (`whitelist: true`)
- Cascade deletes (intentional or accidental?)
- Unique constraints
- Foreign key constraints

**Red flags:**
- Multiple `save()` calls without transaction wrapper
- Missing `@IsNotEmpty()`, `@IsEmail()`, etc. on DTOs
- Entities exposed directly from controllers
- No DB constraints on critical business rules

### 3. Error Handling (P1-P2)

**What to check:**
- Catch blocks that swallow errors
- Appropriate HTTP status codes
- Error messages don't leak internals
- Logging includes context (request ID, user ID)
- Domain errors mapped to HTTP errors
- Graceful degradation

**Red flags:**
```typescript
// P1: Swallowed error
catch (e) {}

// P1: Generic error loses context
catch (e) { throw new InternalServerErrorException(); }

// P2: Stack trace to client
catch (e) { return { error: e.stack }; }
```

### 4. Architecture Boundaries (P1-P2)

**What to check:**
- Controllers only call application services
- No circular module dependencies
- Module exports are intentional
- Cross-context integration via events or interfaces
- Proper DI scopes (singleton vs. request)
- Domain entities don't leak to presentation

**Red flags:**
- Controllers inject repositories
- `forwardRef()` in module imports
- Shared mutable state in singleton services
- Database entities as HTTP responses

### 5. Testing (P1-P3)

**What to check:**
- Coverage percentage (domain >90%, app >80%, overall >70%)
- Critical paths have E2E tests
- Domain logic has unit tests
- Repositories have integration tests
- Tests are deterministic (no random data, no time dependencies)
- No skipped tests in main branch

**Output:**
```
[P1] TESTING: UserService.createUser has no tests
  File: src/users/application/user.service.ts:12
  Impact: Critical business logic untested
  Fix: Add unit tests covering happy path and error cases
  
[P2] TESTING: Low coverage in billing module (45%)
  Module: src/billing/
  Impact: Risky to refactor
  Fix: Add tests for domain services first (highest value)
```

### 6. Performance (P2-P3)

**What to check:**
- N+1 query patterns
- Missing indexes on query columns
- Large payloads without pagination
- Synchronous processing that should be async
- Missing caching on expensive reads
- Database query explain plans for slow endpoints

**Red flags:**
```typescript
// P2: N+1 queries
for (const user of users) {
  user.orders = await this.orderRepo.findByUserId(user.id);
}

// P2: Unbounded query
findAll() { return this.repo.find(); } // No pagination

// P3: Expensive computation on every request
// (should cache or precompute)
getStats() { /* complex aggregation */ }
```

### 7. Observability (P2-P3)

**What to check:**
- Structured logging (not just console.log)
- Request IDs for tracing
- Key metrics exposed (health endpoint, Prometheus metrics)
- Error tracking integration (Sentry, etc.)
- Meaningful log levels (DEBUG vs INFO vs ERROR)

**Output:**
```
[P2] OBSERVABILITY: No request correlation IDs
  Impact: Can't trace requests across services
  Fix: Add middleware to generate and log request IDs
  
[P3] OBSERVABILITY: Using console.log instead of Logger
  Files: 15 files in src/
  Fix: Replace with NestJS Logger service
```

## Audit Process

1. **Run static analysis:**
   ```bash
   npx nestwise check
   npm audit
   npm run test:cov
   ```

2. **Manual review:**
   - Read ARCHITECTURE.md to understand conventions
   - Check critical paths (authentication, payment, data writes)
   - Review recent PRs for drift from conventions
   - Look for copy-paste code (DRY violations)

3. **Categorize findings:**
   - **P0 (Blocking):** Security issues, data corruption risks, production incidents waiting to happen
   - **P1 (High):** Maintainability issues, missing tests on critical paths, significant tech debt
   - **P2 (Medium):** Code smells, performance issues, missing observability
   - **P3 (Low):** Style inconsistencies, minor improvements, nice-to-haves

4. **Provide context:**
   - Each finding needs: file, line, issue, fix
   - Link to ARCHITECTURE.md sections or ADRs
   - Estimate effort (minutes, hours, days)

## Output Format

```markdown
# Architecture Audit: [Module/Feature Name]

**Date:** [Date]
**Scope:** [What was audited]
**Overall Score:** [0-100, based on severity-weighted findings]

## Summary

- P0 findings: X (must fix before ship)
- P1 findings: Y (fix within sprint)
- P2 findings: Z (fix within month)
- P3 findings: W (fix when convenient)

## Critical Issues (P0)

[Detailed findings]

## High Priority (P1)

[Detailed findings]

## Medium Priority (P2)

[Summary, detailed findings optional]

## Low Priority (P3)

[Summary only, or list]

## Recommendations

[High-level guidance, not just a list of fixes]

1. **[Theme]:** [Recommendation and reasoning]
2. **[Theme]:** [Recommendation and reasoning]

## Good Patterns Observed

[Call out what's done well, so it gets repeated]

- [Pattern]: [Where it's done well]
```

## Scoring Rubric

```
100 points possible:
- Security: 30 points (P0 = -10 each, P1 = -3 each)
- Data Integrity: 20 points (P0 = -10 each, P1 = -3 each)
- Error Handling: 15 points (P1 = -3 each, P2 = -1 each)
- Architecture: 15 points (P1 = -3 each, P2 = -1 each)
- Testing: 10 points (P1 = -3 each, P2 = -1 each)
- Performance: 5 points (P2 = -1 each, P3 = -0.5 each)
- Observability: 5 points (P2 = -1 each, P3 = -0.5 each)

95-100: Excellent
85-94: Good
70-84: Needs attention
<70: Significant issues
```

## After Auditing

1. Present the full report
2. Ask: "Should I fix the P0/P1 issues now, or do you want to triage them first?"
3. If fixing, work top-to-bottom by priority
4. Create GitHub issues for P2/P3 items to track as tech debt

## Anti-Patterns

- **Audit-Driven Development:** Don't audit before there's something working to audit
- **Nitpicking:** Don't flag style issues as P0; they're P3 at most
- **No Context:** Every finding needs "why it matters" not just "this is wrong"
- **Analysis Paralysis:** Don't block shipping on P3 items
- **Invented Standards:** Cite ARCHITECTURE.md or industry standards, not personal preference
