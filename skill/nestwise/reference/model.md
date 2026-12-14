# How to model

The model is a set of decisions the business can recognize. Full DDD effort goes only to the core subdomain. A supporting subdomain gets the same layout and a thinner domain. A generic subdomain wraps a library and stays free of the product's rules. The `ddd` preset is on for contexts in the core, and off elsewhere unless an ADR turns it on. The `specs` preset is on for those same core contexts by default, and off elsewhere unless an ADR turns it on. `specs` does not require `ddd`. Layout rules still apply to every context.

Do not invent a type, a rule, a relationship, or a code name. Ask with [modeling-questions.md](modeling-questions.md). If the answer is still missing when the round limit is reached, write it in `DOMAIN.md` Open Questions with the assumed default.

## What to produce

| Result | Where it is recorded |
| --- | --- |
| Domain vision, about a page, in the business's words | `BUSINESS.md` Domain Vision Statement |
| Subdomain name, type (`core`, `supporting`, or `generic`), why, build/adopt/buy, investment | `BUSINESS.md` Subdomains table |
| Which contexts are in the core, so they receive the `ddd` and `specs` presets | `nestwise.config.json` `subdomains.<name>.type` and `contexts.<name>.presets` |
| Bounded context: what it owns, what it must not own, which subdomain it sits in | `DOMAIN.md` Bounded Contexts. Path `src/<subdomain>/<context>` in `contexts.<name>.path` |
| Aggregate: root, members, invariant ids, transaction scope, create/rehydrate, repository for the root only | `DOMAIN.md` aggregate card. Root name also in `contexts.<name>.aggregates` when the code has an ORM class |
| Value object: immutable, checked at creation. A number is not money | `DOMAIN.md` Value Objects table. Only when this project has the concept |
| Context-map relationship | `DOMAIN.md` context map table, and `dependsOn: [{ context, relationship }]`. `separate-ways` allows no import |
| Ubiquitous language: term, code name, meaning, forbidden synonyms | `DOMAIN.md` glossary. `glossary` in config points at that file |
| A choice that is not the default in the decision table | An ADR in `docs/decisions/`, and the config or table that ADR names |
| Anything still unknown | `DOMAIN.md` Open Questions. Not the other sections |

## How to classify

1. Walk one real case. The nouns that show up are candidates, not a model yet.
2. Mark the part the business would not buy or outsource. That part is the one core subdomain. Everything solved by a library or a vendor is generic. The rest, if it is necessary and not the differentiator, is supporting.
3. Put each bounded context inside its subdomain folder, even when the subdomain has only one context. One Nest module per context. The subdomain folder is not a module.
4. Draw an aggregate only around rules that must hold at commit. Other aggregates are referenced by id. One transaction per aggregate unless an ADR says otherwise.
5. Name the relationship. Inside one modular monolith the default is an in-process call to `public-api.ts` (`customer-supplier` when one side supplies the other). A port and adapter is for an external system, or for models that do not fit. No shared kernel until both sides must change the same concept together.
6. Give each term one code name. A word that means two things is a context split, after an ADR, not two columns in one class.

## What not to do

- Do not spend the aggregate, value-object, and invariant work on a generic subdomain. Adopt the library.
- Do not add a command bus, a query bus, or a second store. That is CQRS, and it needs an ADR after reads and writes have diverged.
- Do not add a domain event unless the caller must still commit when the other side fails.
- Large-scale structure (responsibility layers, knowledge level) stays out unless an ADR asks for it.
- The checker enforces the layout, and the model rules in [model-rules.md](model-rules.md) when a context's presets include `ddd`. Whether a boundary is the right one is `critique`, not a rule.
