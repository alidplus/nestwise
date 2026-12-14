# Modeling questions

Ask these before writing a model. The answers become the artifacts in [model.md](model.md). Do not invent an answer the business did not give. Paraphrase the ideas. Do not copy the book.

## Limits

- At most five questions in a round.
- Ask the one with the highest uncertainty first. Skip a question the context files, an ADR, or the code already answer.
- At most three rounds. Then stop.
- Anything still unknown goes into `DOMAIN.md` Open Questions: the question, the assumed default, and why it is still open. The assumed default is not a fact. Do not copy it into the vision, the subdomains table, an aggregate card, the glossary, or the context map as if the business had said it.
- The business interview in [init.md](init.md) (purpose, money, stage, tenancy, constraints, non-goals) is not part of this cap. This cap is the model-building questions and the per-project decisions that are still open.

## The questions

| Question | What it decides | Book |
| --- | --- | --- |
| Walk me through one real case end to end, with names and times. | The scenario, and the concepts that only show up in the middle of it. | pp.7–12 |
| Which part would you never buy or outsource? Which would you happily buy? | Core, supporting, or generic. | pp.400–409 |
| Which 3 rules, if broken, cost money or trust? | The invariants, and which object is the aggregate root. | p.128 |
| What happens if two people do this at the same moment? | How small the aggregate is, and what is locked with the root. | pp.130–134 |
| If X changes later, should existing records change too? | Copy the value onto the other aggregate, or keep a reference by id. | p.134 |
| Which rule must hold instantly, and which may lag by minutes? | What is inside the transaction, and what can be a later reaction. | p.128 |
| Which words do people use for this? Does any word mean two things? | Glossary code names, forbidden synonyms, and whether to split a context. | pp.24–35, 336 |
| Whose change breaks whom? Is there an outside model you must follow? | The context-map relationship, and whether a port is required. | pp.344–378 |
| Where does the current code or plan feel awkward? | A missing concept. Do not invent a name for it. Ask, or leave it in Open Questions. | pp.210–216 |

Pages are citations, not quotations.

## Who asks what

- **init** asks these at project level, plus every per-project decision below that the interview has not already closed. Then it writes the files [model.md](model.md) lists.
- **shape** asks the subdomain, glossary, and relationship questions for the new capability only.
- **plan** asks, per use case: which aggregate owns the write, which invariant id it touches, and whether another context must answer before commit or may learn later.
- **decide** asks the one row below that matches the topic, if that row is still open. It does not run the whole loop.
- **critique** does not interview. It scores the Model dimension with the six checks below.
- **how** does not run the loop. When the question is about the model, the command it names is told to load this file.

## Six checks for critique

Score these together as one Model dimension. They are the assessment questions on p.490, paraphrased:

1. Can you draw the context map from `DOMAIN.md`?
2. Is there one language, with code names, rather than two words for the same thing?
3. Is the core subdomain named, and is that where the effort went?
4. Does the technology serve that model, or fight it?
5. Are the skills for that model actually on the team?
6. Do the developers treat the domain as the point of the work?

A missing fact is a low score with a pointer at Open Questions. It is not a reason to fill the gap.

## Decisions Nestwise makes per project

Each row is a choice for this product. The defaults are what to write when the project has not decided yet. They are not a fixed architecture. The Model question column is the loop question that raises the row. `decide` writes the ADR when the row comes up after init.

| Decision | Question | Model question | Criteria | Default | Where it's recorded |
| --- | --- | --- | --- | --- | --- |
| Subdomain types and the `ddd` preset | Which part would you never buy or outsource? | Which part would you never buy or outsource? Which would you happily buy? | Core is what makes the product different and valuable. Generic is a problem solved elsewhere. Supporting is necessary and not the differentiator. | Exactly one core subdomain. Its contexts turn on `ddd`. Supporting and generic contexts omit the preset unless an ADR turns it on. | `BUSINESS.md` subdomains table, an ADR, `contexts.<name>.presets` |
| Which contexts are spec-governed | Which rules change often, or cost money or trust if built wrong? | Which 3 rules, if broken, cost money or trust? | Core contexts, and any context whose rules follow the market. A generic context rarely needs a spec. | Core contexts list `specs`. Others omit it unless an ADR turns it on. `specs` does not require `ddd`. | `contexts.<name>.presets` |
| Where specs live | Who edits specs besides developers? | None. It comes up at init. | In the context when developers own them. A docs mirror when other people edit docs without source access. | `specs/` inside the context. | `specs.path` |
| Id prefix per context | None. Derived from the context name. | None. | Two to five letters, unique in the project. | The first letters of the context name. Ask when two contexts would share one. | `contexts.<name>.specPrefix` |
| When an amend needs an ADR | Does it change an invariant, retire a rule people rely on, or touch another context? | Which 3 rules, if broken, cost money or trust? | An ADR when any answer is yes. Otherwise the Changes line, with its reason, is enough. | Yes to any of those means an ADR. | An ADR, and the spec's `changed-by` |
| Shared kernel or conformist | Do two contexts need the same concept, and will they change it together? | Whose change breaks whom? Is there an outside model you must follow? | Share only when both sides must agree on the same meaning and change it together. Otherwise the downstream conforms, or translates. | No shared kernel. Identifiers cross as plain values. | Context map table, an ADR, `dependsOn` |
| Where generic subdomains live | Is this solved by a library or vendor? Does it carry rules specific to the business? | Which part would you never buy or outsource? Which would you happily buy? | Generic code stays free of business specifics. Split it out when it is reused or adopted. Identity, notifications, and files are the usual cases. | Its own generic subdomain folder, wrapping the adopted library. | `BUSINESS.md` subdomains table, an ADR, the layout |
| Anticorruption port vs direct public API | Does the upstream model fit the downstream one? Could the upstream change independently? | Whose change breaks whom? Is there an outside model you must follow? | A port and adapter when the models differ, the upstream is external, or it may be replaced. A direct call to `public-api.ts` when both share the language and one team owns both. | Direct call to `public-api.ts` inside one modular monolith. A port and adapter for an external system. | An ADR, the context map translation column |
| Aggregate boundary | What must be consistent at commit? What happens under concurrency? | What happens if two people do this at the same moment? | Inside the boundary, invariants hold at commit. Across aggregates they may lag. | Small aggregates. References to other aggregates by id. | `DOMAIN.md` aggregate card. An ADR when a transaction spans aggregates. |
| Call, event, or CQRS between contexts | Must the caller commit even if the other side fails? Have reads diverged from writes? | Which rule must hold instantly, and which may lag by minutes? | An event only when the caller must still commit. CQRS only after reads and writes diverge. | An in-process call. | An ADR |
| Validation library | Is there an existing choice in the codebase or on the team? | None. The technical-constraints interview raises it. | Follow what exists. Otherwise pick one library and use it at every boundary. | The project's existing choice, otherwise class-validator. | `ARCHITECTURE.md` validation section |
| Departing from the layout | Is there a measured reason to differ? | None. It comes up when a path would leave [layout.md](layout.md), then `decide`. | Only performance, a library constraint, or regulation. | Follow the layout in [layout.md](layout.md). | An ADR |
