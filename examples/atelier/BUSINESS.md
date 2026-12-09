# Business Context

## Product Purpose

Atelier is a workspace for small client-service firms. A firm pays so its people can track engagements and send invoices without sharing another firm's book of work.

## Business Model

Subscription per firm (the tenant). The buyer is the firm's owner. Staff are members. Pricing is a flat monthly seat fee. Usage billing is out of scope.

## Tenancy

Multi-tenant. One database, rows scoped by organization id. The tenant on a request is the organization in the signed session, after membership is checked. A caller cannot name a tenant in the body.

## Users

- **Owner:** opens the firm, invites later (not in this slice), and can read and write that firm's work.
- **Member:** works inside one firm. This slice issues the membership row; invite flow is a later phase.

## Growth Stage

`MVP`. One firm, a handful of engagements, invoices copied as values. The next 12 months has to survive more firms in the same process, not a second deployable.

## Value Streams

1. **Open a firm** — register → create the organization → receive a tenant-scoped session.
2. **Run the work** — open an engagement under the current firm.
3. **Get paid** — issue an invoice for that firm. The invoice stores the customer name and amount. It does not read the engagement tables.

## Constraints

One team, one Postgres database, NestJS 11, TypeORM. No compliance regime beyond keeping firms' rows apart.

## Non-Goals

Microservices, CQRS, event sourcing, a payment gateway, and reading another context's tables. Billing does not import engagements.
