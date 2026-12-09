# Harden

Make a module production-safe: validation, authorization, idempotency, transactions, rate limits, and error handling. Stay inside the module's current design. Hardening is not a redesign.

## When to use

- A feature works on the happy path and is about to be used by real tenants
- `audit` returned P0 or P1 findings in a specific area
- The user names a controller, use case, or webhook

## Walk the path

For the target use case, trace one write from the HTTP boundary to the database and check each of these. Fix the ones that fail. Do not "improve" ones that already hold.

1. **Boundary.** The body, query, and params are DTO classes. `ValidationPipe` is global with `whitelist: true` and `forbidNonWhitelisted: true`. Extra fields never reach the service.
2. **Identity.** The actor comes from the auth guard, not from a client-supplied `userId` or `tenantId` in the body.
3. **Authorization.** The use case checks that this actor may touch this aggregate (tenant membership, role, or ownership). A 401 is not a substitute for a 403.
4. **Invariant.** The domain rejects illegal states before any `save`. The test shows the rejection.
5. **Transaction.** Every multi-write use case is one transaction. A failure rolls back all of them.
6. **Idempotency.** Webhooks, payments, invites, and "create if not exists" accept a client or provider key and store the result of the first success.
7. **Rate limit.** Login, password reset, public signup, and any endpoint that calls a paid third party have a throttle.
8. **Errors.** Domain failures become the HTTP status `ARCHITECTURE.md` names (usually 409 for conflicts, 422 for invariant failures, 404 for missing-in-this-tenant). The client message has no SQL, stack, or other tenant's ids. The log line has the request id and the aggregate id.
9. **Secrets and queries.** No new `process.env`. No string-built SQL.
10. **Failure of the dependency.** If a payment or email provider is down, the use case either records a retryable state or fails the transaction. It does not catch and return success.

## Output

A short list of what was weak, what you changed, and the check command. Run `npx nestwise check` on the files you touched. Leave P3 findings listed, not silently expanded into a rewrite.
