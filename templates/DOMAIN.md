# Domain Model

<!-- nestwise:context domain 1 -->

## Bounded Contexts

### [Context name]

- **Subdomain:** [name] ([core | supporting | generic]), from BUSINESS.md.
- **Responsibility:** What this context owns, and what it must not own.
- **Aggregates:** The consistency boundaries. Each one has a card below.
- **Publishes:** Domain events other contexts may hear.
- **Depends on:** The rows in the context map where this context is downstream.

## Context Map

One row per dependency. Relationship is one of `customer-supplier`, `conformist`, `anticorruption-layer`, `shared-kernel`, `separate-ways`, `open-host`. Which one this project uses is a decision, recorded as an ADR when it is not the obvious in-process call. A shared kernel stays small and exists only when both sides must change the same concept together. `separate-ways` means no import.

| Upstream | Downstream | Relationship | Translation | Contract test |
|---|---|---|---|---|
| [upstream context] | [downstream context] | customer-supplier | [public-api.ts, or a port in the downstream context] | [path, or none] |

## Ubiquitous Language

Terms the code must use. The code name is the class and file name. A forbidden synonym is a word a ticket might use that must be translated, not copied into code.

| Term | Code name | Meaning | Forbidden synonyms |
|---|---|---|---|
| [Term] | [CodeName] | [Definition] | [near miss, or none] |

## Value Objects

Immutable values, checked when they are created. A number is not money. Add a row only when this project has the concept.

| Name | Meaning | Used by |
|---|---|---|
| [Money] | [amount and currency] | [aggregate] |

## Aggregates

One card per aggregate. Invariant ids are cited by tests, plans, and ADRs. One aggregate per transaction unless an ADR says otherwise.

### [Aggregate]

- **Context:** [context]. **Subdomain:** [subdomain] ([type]).
- **Root:** [root entity]. **Members:** [inner entities], [value objects].
- **Invariants:**
  - [XX-1] [rule]. Guard: [file] + [test]
  - [XX-2] [rule]. Guard: [constraint or policy] + [test]
- **Transaction scope:** one [Aggregate] per transaction, unless an ADR allows otherwise.
- **Creation:** [Root].create(...) for new, [Root].rehydrate(...) from storage.
- **Repository:** yes, for the root only.
- **Rules that may lag, with their time limit:** none

## Domain Events

| Event | Published by | When | Consumed by |
|---|---|---|---|
| [Name] | [Context] | [Trigger] | [Contexts] |

Empty is allowed. Do not invent events to fill the table.

## Open Questions

Anything still unknown. The assumed default is what the agent used so it could continue. It is not a fact. Do not copy an assumption into the sections above as if the business had said it.

| Question | Assumed default | Why it is still open |
|---|---|---|
| [question] | [default] | [what was not answered] |
