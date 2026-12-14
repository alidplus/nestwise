# Evolve

The business changed. Update the context files and write the migration plan before changing code.

## When to use

- Pricing, tenancy, compliance, or the primary user changes
- A context boundary that used to be right is now wrong
- The growth stage changed (MVP to growth, growth to scale) and the architecture should catch up on purpose

## Steps

Read [layout.md](layout.md) before you name a path. Read [spec-format.md](spec-format.md) before you change `specPrefix` or the `specs` block. A stage change does not relocate files. New capabilities add folders inside the same skeleton. A new language boundary adds a context folder inside the subdomain, after an ADR.

1. **State the change** in business language, against the current `BUSINESS.md`. What was true, what is true now.
2. **Update `BUSINESS.md`.** Value streams, constraints, non-goals, stage. Keep history in a short "What changed" note with the date, rather than rewriting the past out of existence.
3. **Update `DOMAIN.md`.** New terms go in the glossary. If a term changed meaning, say so. Move capabilities between contexts only when their consistency boundary moved.
4. **Decide the technical consequence.** Most business changes do not justify a new service. Prefer: a new module in the monolith, a new column with a migration, a new policy on an existing aggregate. A new deployable, a new database, or CQRS needs an ADR (`decide`).
5. **Write the migration plan.**
   - Schema migrations, in order, expandable and contractive steps separated so each deploy is safe.
   - Data backfill, and what happens to in-flight tenants.
   - Code sequence: write path first, then read path, then delete the old path.
   - How to tell it worked (a query, a metric, a test).
6. **Update `ARCHITECTURE.md` and `nestwise.config.json`** so the allowed imports match the plan, not the legacy shortcuts. A new core context gets `"presets": ["ddd", "specs"]` and a `specPrefix`. Do not drop `specs` or `specPrefix` from a core context that already has them. A supporting or generic context keeps `specs` off unless an ADR turns it on. Keep the top-level `specs` block when any context lists the preset. `specs` does not require `ddd`.
7. Stop. Implement only when the user accepts the plan. Implementation then goes through `plan` and `scaffold`, not through a drive-by rewrite.

## Output

The edited docs, the ADR if one was required, and the migration plan as a numbered sequence. Call out anything that cannot be migrated without downtime or a manual step.
