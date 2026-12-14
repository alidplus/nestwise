# Layout

One skeleton at every stage. The stage in `BUSINESS.md` changes how many folders exist, not where a file goes. A folder exists only when it has a file. Do not flatten a context because the project is an MVP.

`init`, `shape`, `plan`, `scaffold`, `evolve`, and `extract` read this file before they name a path. `ARCHITECTURE.md` records the project's real tree. Departing from this layout is a `decide` ADR.

## src/

```text
src/
├── main.ts                         # bootstrap only
├── app.module.ts                   # imports platform modules + one module per context
├── platform/                       # app infrastructure; knows no domain words
│   ├── config/                     # config module (@Global), env schema
│   ├── database/                   # connection, data source, migrations/
│   ├── http/                       # exception filter, validation pipe
│   └── health/
├── shared-kernel/                  # only when this project decided to have one
├── <subdomain>/                    # problem area; not a Nest module
│   └── <context>/                  # bounded context; always nested here
├── <subdomain>/
│   └── <context>/
└── <subdomain>/
    └── <context>/
test/
└── e2e/<context>/*.e2e-spec.ts     # critical value stream only
```

The top of `src/` is domain words: one folder per subdomain. `platform/` is the exception. `main.ts` and `app.module.ts` stay at the root.

A bounded context is always a folder inside its subdomain, even when that subdomain has only one context. The extra directory means a second context in the same subdomain never moves code.

`shared-kernel/` is plain TypeScript and has no Nest module. Omit the folder until an ADR says this project shares a concept that both sides must change together. Do not put a generic subdomain there by default.

Where a generic subdomain lives (identity, notifications, files) is a decision for this project. The default is its own subdomain folder, wrapping an adopted library. Do not hard-code a home for it in this file.

Illustration only, using this repo's Atelier example. Subdomain types are chosen during `init`, not by this file:

```text
src/
├── main.ts
├── app.module.ts
├── platform/
│   ├── config/
│   └── database/migrations/
├── shared-kernel/                  # only if an ADR says so
├── billing/                        # subdomain
│   └── billing/                    # context Billing
├── client-work/
│   └── engagements/                # context Engagements
└── tenancy/
    └── tenancy/                    # context Tenancy
```

## Nest modules

- One Nest module per bounded context, at the context root: `<context>.module.ts`.
- A subdomain folder is not a Nest module. An aggregator module re-exports and becomes a god module.
- A large context may hold more than one Nest module in that same folder. A context is not the same thing as a module.
- Platform modules (config, database, health) live under `platform/`.
- A module exports only the provider that `public-api.ts` names.

## Inside a context

```text
src/<subdomain>/<context>/
├── <context>.module.ts
├── public-api.ts                      # the only file another context may import
├── specs/                             # living specs, markdown only; not counted by folder-size
│   └── <feature>.md
├── domain/                            # no Nest, no TypeORM, no validation library
│   └── <aggregate>/
│       ├── <aggregate>.ts
│       ├── <value>.ts
│       ├── <aggregate>.repository.ts  # port: abstract class, the DI token
│       └── <aggregate>.spec.ts
├── application/
│   ├── ports/
│   │   └── <need>.port.ts             # what this context needs, in its own words
│   ├── <verb-noun>/
│   │   ├── <verb-noun>.use-case.ts
│   │   ├── <verb-noun>.input.ts
│   │   └── <verb-noun>.use-case.spec.ts
│   └── queries/                       # reads: no aggregate, return views
│       └── <verb-noun>/
├── infrastructure/
│   ├── persistence/
│   │   ├── <aggregate>.orm-entity.ts  # @Entity lives only here
│   │   ├── <aggregate>.mapper.ts
│   │   ├── typeorm-<aggregate>.repository.ts
│   │   └── typeorm-<aggregate>.repository.int-spec.ts
│   └── <name>.adapter.ts              # implements a port
└── presentation/
    └── <context>.controller.ts
```

Supporting contexts use the same skeleton with a thinner domain. A generic context may skip `domain/` when this project decided it only wraps a library.

`specs/` holds one markdown file per feature for a context that uses the `specs` preset. It is not code. `folder-size` does not count it, because the checker does not treat markdown as source. The folder is absent until the first spec exists. A project that edits specs outside the source tree sets `specs.path` to `docs/specs/{subdomain}/{context}` instead. The file format is [spec-format.md](spec-format.md).

`application/queries/` is not CQRS. There is no bus and no second store. A read that does not need the aggregate lives there. A command bus, a query bus, or a separate read model is CQRS and needs an ADR.

Another context is reached through its `public-api.ts` when `mayImport` allows it. A port plus an adapter is for when this project decided the upstream model does not fit, or the upstream is outside the process. Do not invent that split in the scaffold.

## Naming

| File | Layer | Holds |
|---|---|---|
| `<aggregate>.ts`, `<value>.ts` | domain | Root, inner entities, values. The glossary's code name. |
| `<name>.policy.ts`, `<name>.specification.ts` | domain | A named rule. A specification is not a test. |
| `<aggregate>.repository.ts` | domain | Port. An abstract class, because a TypeScript interface is not a Nest token. |
| `<verb-noun>.use-case.ts`, `.input.ts` | application | One use case and its validated input, in the validation library `ARCHITECTURE.md` names. |
| `<name>.query.ts`, `<name>.view.ts` | application | A read and its response shape. |
| `<name>.port.ts` | application | What this context needs from outside. |
| `.orm-entity.ts`, `.mapper.ts`, `typeorm-<x>.repository.ts`, `.adapter.ts` | infrastructure | TypeORM, and other contexts. |
| `<context>.controller.ts` | presentation | HTTP only. Split by audience when access differs. |

Folders are kebab-case domain words. Application classes are named use case, so `.service.ts` stays available when Service is a domain word.

No `index.ts`. Exactly one `public-api.ts` per context, with explicit named exports. Barrels hide dependencies. One named entry makes every cross-context import greppable.

## Tests

- Unit: `*.spec.ts` beside the code.
- Postgres integration: `*.int-spec.ts` beside the adapter.
- Contract: `*.contract.spec.ts` in the upstream context, when this project uses a customer-supplier relationship.
- End to end: `test/e2e/<context>/` for the critical value stream only.

`.spec.ts` is a test. A specification predicate is `<name>.specification.ts`.

## Dependency direction

Presentation depends on application. Application depends on domain. Infrastructure depends on domain ports and does not leak into domain. Domain imports none of application, infrastructure, presentation, `@nestjs/*`, TypeORM, or a validation library.

`@Entity` classes live only under `infrastructure/persistence/` or `platform/database/`.

## From MVP to scale

1. **MVP.** The skeleton above, but a folder exists only when it has a file. One aggregate folder. One folder per use case.
2. **More use cases.** Each is a new folder. Past about ten, group them under `application/<aggregate>/`.
3. **New aggregate.** New `domain/<aggregate>/` with its own repository port, and a section in `DOMAIN.md`.
4. **New language.** When a word starts meaning two things, `decide` writes an ADR and a new context folder appears inside the subdomain. Existing files stay put until that ADR.
5. **Extraction.** The context already has its own module, `public-api.ts`, and tables. Moving it to another process swaps one adapter. It does not invent a new tree.

Split when a folder is doing too much: about 12 files in one folder (tests not counted), an aggregate folder above about 8, a glossary term with two meanings, or a context importing three or more others. Those are signals for `decide`, not a silent rewrite.

## What the checker config records

`nestwise.config.json` (or the `nestwise` fence) keeps `contexts` and `shared`. Set `contexts.<name>.path` to `src/<subdomain>/<context>`. Put `src/platform` in `shared`. Add `layout.sharedKernel` and `src/shared-kernel` to `shared` only when that folder exists.

Schema v2 also stores `layout`, `subdomains` (`type` is `core`, `supporting`, or `generic`), `contexts.<name>.subdomain`, `presets`, `specPrefix`, `aggregates`, `dependsOn`, `glossary`, and `specs`. A context in a core subdomain gets `"presets": ["ddd", "specs"]` unless this project turns `specs` off. Supporting and generic contexts omit both unless an ADR turns one on. `specs` does not require `ddd`. `mayImport` still loads. A `dependsOn` entry other than `separate-ways` is also an allowed import.

When `subdomains` is present, the checker runs the layout rules in [layout-rules.md](layout-rules.md) for every context, with or without the `ddd` preset. A config with no `subdomains` key is the pre-layout format: those rules are skipped and `check` prints an info note that is not a finding. An empty `subdomains` object opts in. `examples/atelier` has no `subdomains` key, so it stays on the pre-layout format until that example is rebuilt. The model rules in [model-rules.md](model-rules.md) run only when a context's `presets` include `ddd`. They read aggregate cards, the glossary, and which layer a relationship may use. The spec rules in [spec-rules.md](spec-rules.md) run only when a context's `presets` include `specs`. They read that context's spec markdown. They stay silent when the preset is off or `subdomains` is absent.
