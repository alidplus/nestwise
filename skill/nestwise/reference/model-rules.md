# Model rules

These rules check the model in [model.md](model.md). They run only for a context whose `presets` include `ddd`. `init` writes that preset on contexts in a core subdomain and leaves it off elsewhere unless an ADR turns it on. Layout rules still run for every context. The `specs` preset is separate. It does not turn these rules on, and `ddd` does not turn the spec rules on. The same text is on the docs site checker page.

A config with no `subdomains` key is the pre-layout format. These rules return nothing, the same way the layout rules do. `examples/atelier` has no `subdomains` key, so `check examples/atelier` does not run them. The skip is the missing key, not a path exception for the example.

`primitive-id` is off until `layout.primitiveIds` is `true`. A context still needs the `ddd` preset. Leave the flag unset when ids stay plain strings.

`cross-context-import` still decides whether an import is allowed at all. `context-public-api` still requires `public-api.ts` for an allowed import. `relationship-violation` is the extra layer check, and only when `dependsOn` names the relationship.

| Rule | Severity | What it flags |
| --- | --- | --- |
| `primitive-money` | P2 | A domain field or parameter named `price`, `amount`, `total`, `fee`, `cost`, or `balance`, typed `number` or `string`. A value object is clean. |
| `primitive-id` | P3 | Opt-in. A domain field ending in `Id` typed `string`. Silent until `layout.primitiveIds` is `true`. A branded type such as `CustomerId` is clean. |
| `aggregate-construction` | P2 | A class in `domain/` whose name is a configured aggregate root, with a public constructor or without `static create()` and `static rehydrate()`. No aggregates configured means no finding. |
| `multi-aggregate-transaction` | P2 | One `transaction` or `startTransaction` callback that names ORM classes of two aggregates (`aggregates.*.orm`). An ignore counts only when its reason cites an ADR or `docs/decisions`. |
| `repository-non-root` | P2 | A `*.repository.ts` file, including `typeorm-<root>.repository.ts`, whose name is not a configured root of that context. No aggregates configured means no finding. |
| `repository-owns-transaction` | P2 | A repository adapter under `infrastructure/` that calls `transaction` or `startTransaction`. The use case owns the commit. A domain port does not. |
| `glossary-drift` | P3 | A class, file, route (`@Controller`), or table (`@Entity`) that uses a forbidden synonym from the glossary as a whole token. Synonyms shorter than 3 characters, and `none`, are skipped. A missing `DOMAIN.md` means no finding. |
| `undeclared-relationship` | P3 | A `mayImport` entry, including a legacy string, with no `dependsOn` relationship. One finding per context. |
| `relationship-violation` | P1 | An upstream import from a layer that relationship does not allow. `customer-supplier`: application or infrastructure. `anticorruption-layer`: infrastructure only. `separate-ways`: no import. `conformist`, `shared-kernel`, and `open-host`: any layer. Runs only when `dependsOn` names the relationship. |
| `missing-contract-test` | P3 | A `customer-supplier` dependency whose upstream context folder exists and has no `*.contract.spec.ts`. The upstream owns the contract. A folder that is not on disk yet is not a finding. |
| `event-naming` | P3 | A file under `domain/.../events/` whose last name token is not past tense (`issued`, `paid`, and the same shape). `InvoiceIssued` is clean. `IssueInvoice` is not. |

Whether a boundary is the right one is still [critique.md](critique.md), not a rule.
