# Decisions Nestwise makes per project

Each row is a choice for this product, recorded in the repo. The defaults are what to write when the project has not decided yet. They are not a fixed architecture.

This file is the decision guide only. The question loop that asks these during init, shape, and plan is not wired yet.

| Decision | Question | Criteria | Default | Where it's recorded |
| --- | --- | --- | --- | --- |
| Subdomain types and the `ddd` preset | Which part would you never buy or outsource? | Core is what makes the product different and valuable. Generic is a problem solved elsewhere. Supporting is necessary but not the differentiator. | Exactly one core subdomain. Its contexts turn on `ddd`. Supporting and generic contexts omit the preset unless an ADR turns it on. | `BUSINESS.md` subdomains table, an ADR, `contexts.<name>.presets` |
| Shared kernel or conformist | Do two contexts need the same concept, and will they change it together? | Share only when both sides must agree on the same meaning and change it together. Otherwise the downstream conforms, or translates. | No shared kernel. Identifiers cross as plain values. | Context map table, an ADR, `dependsOn` |
| Where generic subdomains live | Is this solved by a library or vendor? Does it carry rules specific to the business? | Generic code stays free of business specifics. Split it out when it is reused or adopted. Identity, notifications, and files are the usual cases. | Its own generic subdomain folder, wrapping the adopted library. | `BUSINESS.md` subdomains table, an ADR, the layout |
| Anticorruption port vs direct public API | Does the upstream model fit the downstream one? Could the upstream change independently? | A port and adapter when the models differ, the upstream is external, or it may be replaced. A direct call to `public-api.ts` when both share the language and one team owns both. | Direct call to `public-api.ts` inside one modular monolith. A port and adapter for an external system. | An ADR, the context map translation column |
| Aggregate boundary | What must be consistent at commit? What happens under concurrency? | Inside the boundary, invariants hold at commit. Across aggregates they may lag. | Small aggregates. References to other aggregates by id. | `DOMAIN.md` aggregate card. An ADR when a transaction spans aggregates. |
| Call, event, or CQRS between contexts | Must the caller commit even if the other side fails? Have reads diverged from writes? | An event only when the caller must still commit. CQRS only after reads and writes diverge. | An in-process call. | An ADR |
| Validation library | Is there an existing choice in the codebase or on the team? | Follow what exists. Otherwise pick one library and use it at every boundary. | The project's existing choice, otherwise class-validator. | `ARCHITECTURE.md` validation section |
| Departing from the layout | Is there a measured reason to differ? | Only performance, a library constraint, or regulation. | Follow the layout in [layout.md](layout.md). | An ADR |
