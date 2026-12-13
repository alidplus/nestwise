# Business Context

<!-- nestwise:context business 1 -->

## Product Purpose

What problem this product solves, for whom, and why they pay. One paragraph. No roadmap.

## Domain Vision Statement

What this domain is, in the language of the business. About a page at most. Not a feature list and not a roadmap.

## Business Model

How money is made. Pricing unit (seat, tenant, usage, take rate). Who the buyer is, if that person is not the user.

## Tenancy

Single-tenant or multi-tenant. What is isolated (data, configuration, brand). How a tenant is identified on a request.

## Users

The people who use the system, and the job each one is done when they leave.

- **[Role]:** [job]

## Growth Stage

`MVP`, `Growth`, or `Scale`. Current evidence (customers, requests, team size), not the hoped-for stage. What the next 12 months has to withstand.

## Value Streams

End-to-end flows that create the value someone pays for. Name the stream, the actors, and the outcome.

1. **[Stream]** — [start] → [outcome]

## Constraints

Facts that remove options: compliance, data residency, latency, team size, existing vendors, budget.

## Non-Goals

What this product will not do, so agents do not build it.

## Subdomains

One row per problem area. `type` is `core`, `supporting`, or `generic`. Which area is core is this project's decision. The suggested default is one core subdomain. Contexts in a core subdomain turn the `ddd` preset on. A supporting or generic context leaves it off unless an ADR turns it on.

| Name | Type | Why | Build, adopt, or buy | Investment |
|---|---|---|---|---|
| [name] | core | [why this is the product, not a library] | build | [where the effort goes] |
