# 0003. Organization id on the session route

- Status: accepted
- Date: 2026-12-09
- Stage: MVP

## Context

After login, a person may belong to more than one firm. The session has to name which firm later routes will use. Putting `tenantId` on a request body would let the client pick a firm they do not belong to.

## Decision

`POST /organizations/:organizationId/session` accepts the id in the route. `ActivateFirmService` loads the membership for that user and only then mints a token whose `tenantId` is that organization. The checker waiver on the parameter points here. Every other route reads the tenant from the token.

## Consequences

- Easier: switching firms is one request, and the check is in one service.
- Harder: the route looks like the anti-pattern until you read this ADR.
- Not doing: a body field named `tenantId`, or trusting the URL without the membership lookup.
