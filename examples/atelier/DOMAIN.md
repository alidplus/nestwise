# Domain Model

## Bounded Contexts

### Identity

- **Responsibility:** Accounts and passwords. It does not know what a firm is.
- **Aggregates:** User.
- **Publishes:** Nothing in this slice.
- **Depends on:** Nothing.

### Tenancy

- **Responsibility:** Organizations and memberships. It decides who belongs to a firm.
- **Aggregates:** Organization, Membership.
- **Publishes:** Nothing in this slice. Opening a firm returns a new session directly.
- **Depends on:** The shared session signer. It does not import identity.

### Engagements

- **Responsibility:** Named pieces of client work inside one firm.
- **Aggregates:** Engagement. The name is required.
- **Publishes:** Nothing.
- **Depends on:** Tenancy, to confirm the actor is a member. It does not query membership tables itself.

### Billing

- **Responsibility:** Invoices owed to a firm. Totals cannot be negative.
- **Aggregates:** Invoice.
- **Publishes:** Nothing.
- **Depends on:** Tenancy, for the same membership check. It does not import engagements. Line items are values on the invoice, not foreign keys into engagements.

## Context Map

Engagements and billing are customers of tenancy. Identity is upstream of tenancy only by user id, which is a string, not an import. The shared kernel is the actor, the session token, and the guards. It has no domain rules.

## Ubiquitous Language

| Term | Meaning | Not the same as |
|---|---|---|
| Firm | The tenant. An organization that pays. | A user |
| Member | A user who belongs to one firm, with a role | The user account |
| Engagement | A named piece of client work | An invoice |
| Invoice | An amount the firm is owed, copied at issue time | An engagement |

## Aggregates and Invariants

### User

- **Invariants:** Email contains `@`. Password is stored only as a hash.
- **Events:** None.

### Organization

- **Invariants:** Created together with an owner membership, in one transaction.
- **Events:** None.

### Engagement

- **Invariants:** Name is non-empty. Organization id comes from the actor.
- **Events:** None.

### Invoice

- **Invariants:** Total is zero or positive. Customer name is non-empty.
- **Events:** None.

## Domain Events

| Event | Published by | When | Consumed by |
|---|---|---|---|
| None yet | — | A reaction that must not roll back the caller would earn one, with an ADR | — |
