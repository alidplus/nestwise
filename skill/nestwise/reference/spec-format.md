# Spec format

One markdown file per feature. It lives in the owning context, in `specs/` next to `<context>.module.ts` and `public-api.ts`, unless `specs.path` says otherwise. The file name is the feature in kebab-case. Past about ten files, group them in a folder per aggregate. A superseded spec stays in place so links keep working.

`init` and `evolve` write the config. They do not write spec files. The blank to copy is [templates/spec.md](../../../templates/spec.md).

## Front matter

```yaml
---
context: billing
feature: issue-invoice
prefix: INV
status: draft
version: 1
updated: 2026-01-15
changed-by: []
superseded-by:
retired: []
---
```

| Field | Required | Meaning |
| --- | --- | --- |
| `context` | yes | The owning bounded context. It must match the context whose folder holds the file. |
| `feature` | yes | Kebab-case, and the same as the file name without `.md`. |
| `prefix` | yes | 2 to 5 letters. It must match that context's `specPrefix`. |
| `status` | yes | `draft`, `accepted`, or `superseded`. |
| `version` | yes | Integer, 1 or more. An amend bumps it. |
| `updated` | yes | `YYYY-MM-DD`. |
| `changed-by` | no | Paths of ADRs that changed this spec, usually `docs/decisions/0007-some-choice.md`. Empty until one was needed. Each path must exist. |
| `superseded-by` | when superseded | Path of the replacement, from the project root or from this file. |
| `retired` | no | Criterion ids that were removed. Never reuse them. |

`draft` is still being written. `accepted` is current. `superseded` is history and points at its successor. Agents that implement a feature read accepted specs only. The checker still reads every status for `spec-status` and `spec-criterion-id`.

## Sections

`## Purpose` is one or two sentences in domain words.

`## Terms` lists glossary terms this feature uses. Every term is a row in `DOMAIN.md`. The checker does not enforce that yet.

`## Criteria` holds the rules. Each rule is a heading:

```markdown
### INV-01 An invoice needs at least one line
Given an engagement with no billable lines
When the firm issues an invoice for it
Then the invoice is rejected as empty
Maps to: Invoice.issue() · invariant IV-1
Verified by: test
```

The id is `PREFIX-NN`, with at least two digits. Numbers only grow. A criterion that changes meaning gets a new id. The old id moves to `retired`.

`Given` is the state before. `When` is what happens. `Then` is the expected change. An EARS sentence may sit under the same heading. The id is what the checker reads. `Maps to` names the aggregate, method, event, or invariant. `Verified by` is `test`, or `manual` with a reason. Those links are not checked in this slice.

`## Open Questions` records what is still unknown, with the assumed default.

`## Changes` is a line per version: the date and the reason.

## When an amend needs an ADR

An amend needs an ADR only when it changes an invariant, retires a rule people rely on, or touches another context. Otherwise the Changes line, with its reason, is enough. When an ADR was written, its path goes in `changed-by`.

## Config

```json
{
  "specs": {
    "path": "specs",
    "watch": ["domain", "application", "presentation"],
    "staleAfterCommits": 5
  },
  "contexts": {
    "billing": {
      "path": "src/billing/billing",
      "presets": ["ddd", "specs"],
      "specPrefix": "INV"
    }
  }
}
```

`specs` is optional. When it is absent, the checker uses `path` `specs`, `watch` `domain`, `application`, and `presentation`, and `staleAfterCommits` 5. `path` without `{subdomain}` or `{context}` is a folder under the context. A pattern such as `docs/specs/{subdomain}/{context}` is from the project root. That is the docs mirror, for people who edit specs without opening `src/`.

`specPrefix` is 2 to 5 letters and unique among contexts that list `specs`. When it is omitted, the checker uses the first letters of the context name (`billing` becomes `BIL`, `client-work` becomes `CW`) and lengthens it when that prefix is already taken.

`presets` may include `specs` without `ddd`, and `ddd` without `specs`. `init` writes both on a core context. A supporting or generic context gets `specs` only when an ADR says so. A core context may drop `specs`. That is a project choice, not a checker error. Dropping `ddd` from a core context is still an error.

`watch` and `staleAfterCommits` are stored now. The stale rule that reads them comes later.

## Where the checker looks

For each context whose presets include `specs`, and only when the config has a `subdomains` key, the checker reads every `.md` file under the specs directory. It also reads that context's test files, so later rules can use them: `*.spec.ts`, `*.int-spec.ts`, `*.e2e-spec.ts`, `*.test.ts`, including `*.contract.spec.ts`, under the context path and under `test/e2e/<context>/`. With the preset off, or with no `subdomains` key, it reads none of this and reports nothing.

`nestwise context` lists each of those files with its status, version, and `updated` date. It does not yet count commits since that date.

A waiver is an entry in `ignores`, or an HTML comment in the spec: `<!-- nestwise-disable-next-line spec-criterion-id -->`, `<!-- nestwise-disable spec-status -->` on the same line, or `<!-- nestwise-disable-file spec-status -->` in the first 40 lines.
