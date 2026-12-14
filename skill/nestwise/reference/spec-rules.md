# Spec rules

These rules check the living specs in [spec-format.md](spec-format.md). They run only for a context whose `presets` include `specs`. `init` writes that preset on contexts in a core subdomain and leaves it off elsewhere unless an ADR turns it on. `specs` does not require `ddd`, and `ddd` does not turn these rules on.

A config with no `subdomains` key is the pre-layout format. These rules return nothing, the same way the model rules do. `examples/atelier` has no `subdomains` key, so `check examples/atelier` does not run them. The skip is the missing key, not a path exception for the example. There is no extra info note.

They read every spec file, whatever its status. A draft is not exempt from a broken id. They do not yet check tests, glossary words, mappings, or staleness.

| Rule | Severity | What it flags |
| --- | --- | --- |
| `spec-status` | P2 | Front matter missing, unclosed, or not valid YAML. A missing field, a feature that is not kebab-case, a prefix that is not 2 to 5 letters, a status other than `draft`, `accepted`, or `superseded`, a version below 1, or an `updated` value that is not `YYYY-MM-DD`. `context` differs from the owning context. `feature` differs from the file name. `prefix` differs from the context's `specPrefix`. A superseded spec whose `superseded-by` is empty or not a file on disk. A `changed-by` path that is not on disk. A `specs.path`, `specs.watch`, or `specs.staleAfterCommits` value that is present and invalid. |
| `spec-criterion-id` | P2 | A `###` heading under Criteria with no id, an id with fewer than two digits, an id whose prefix is not this context's `specPrefix`, a duplicate id in the context, an id that is also in `retired`, or a heading with an id and no title. `specPrefix` that is not 2 to 5 letters, or the same prefix on two contexts that list `specs`. |

An accepted spec with no criteria yet is quiet. A specs folder that does not exist yet is quiet. `spec-mapping-broken` and the test-link rules are not in this slice.

Whether a criterion is the right rule is still [critique.md](critique.md), not a rule.
