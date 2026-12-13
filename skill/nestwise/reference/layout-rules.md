# Layout rules

These rules check the skeleton in [layout.md](layout.md). They run for every context when `nestwise.config.json` has a `subdomains` key, whether or not `presets` includes `ddd`. The same text is on the docs site checker page.

A config with no `subdomains` key is the pre-layout format. The rules return nothing, and `check` prints one info note. That note is not a finding and does not change the exit code. An empty `subdomains` object opts in. `examples/atelier` has no `subdomains` key, so `check examples/atelier` skips these rules. The flat `src/<context>` tree stays until that example is rebuilt. The skip is the missing key, not a path exception for the example.

`mayImport` still applies. A `dependsOn` entry other than `separate-ways` is also an allowed import. An allowed cross-context import must go through `public-api.ts`. Aggregate cards, the glossary, and which layer a relationship may use are the model rules in [model-rules.md](model-rules.md). Those run only when the context's `presets` include `ddd`.

| Rule | Severity | What it flags |
| --- | --- | --- |
| `src-layout` | P2 | A top-level `src/` entry that is not a declared subdomain, `platform/`, `shared-kernel/`, `main.ts`, or `app.module.ts`. A context that is not nested at `src/<subdomain>/<context>`. A loose file directly in a subdomain folder. |
| `layer-direction` | P1 | Domain importing application, infrastructure, presentation, `@nestjs/*`, TypeORM, or a validation library. Application importing infrastructure or presentation. Presentation importing infrastructure. |
| `orm-entity-leak` | P1 | A TypeORM `@Entity` class defined or imported outside `infrastructure/persistence/` or `platform/database/`. |
| `file-role-placement` | P2 | A role suffix in the wrong layer. `.controller.ts` outside presentation. `.orm-entity.ts` outside infrastructure (persistence and `platform/database/` are allowed). |
| `context-public-api` | P1 | A cross-context import that the boundary allows, but not through `public-api.ts`. A forbidden import stays on `cross-context-import` only. |
| `folder-size` | P3 | A folder above `layout.maxFilesPerFolder` (default 12). Tests are not counted. The finding says how to split. |
| `barrel-file` | P3 | Any `index.ts` under `src/`. |
| `shared-kernel-purity` | P1 | `shared-kernel` importing a subdomain, platform, Nest, or an ORM. Also more than 10 files. |
| `platform-domain-free` | P1 | `platform/` importing subdomain code. |
| `generic-depends-on-core` | P1 | A generic subdomain importing a core or supporting subdomain. |
| `subdomain-unclassified` | P2 | A context with no subdomain, or a subdomain with no `core`, `supporting`, or `generic` type. |
