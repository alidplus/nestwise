# Domain Model

<!-- nestwise:context domain 1 -->

## Bounded Contexts

### [Context name]

- **Responsibility:** What this context owns, and what it must not own.
- **Aggregates:** The consistency boundaries.
- **Publishes:** Domain events other contexts may hear.
- **Depends on:** Other contexts, and whether the dependency is an application call or an event.

## Context Map

How the contexts relate. Use a real relationship: customer/supplier, conformist, anti-corruption layer, or shared kernel. Shared kernel stays small.

## Ubiquitous Language

Terms the code must use. If a synonym appears in a ticket, translate it here.

| Term | Meaning | Not the same as |
|---|---|---|
| [Term] | [Definition] | [Near miss] |

## Aggregates and Invariants

### [Aggregate]

- **Invariants:** Rules that are always true when the transaction commits.
- **Events:** What is published when they change.

## Domain Events

| Event | Published by | When | Consumed by |
|---|---|---|---|
| [Name] | [Context] | [Trigger] | [Contexts] |
