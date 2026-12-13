# Extract

Reverse-engineer `BUSINESS.md`, `DOMAIN.md`, and `ARCHITECTURE.md` from an existing NestJS codebase. Use this when the code is the only source of truth. Use `document` when the business context already exists and only the architecture doc is stale.

## When to use

- An existing NestJS app has no Nestwise context files
- The user wants agents to stop inventing a second architecture

## How to read the code

Read, do not guess past the evidence:

- `package.json` dependencies (Nest version, TypeORM or Prisma, queue, cache, auth)
- `src/**/*.module.ts` imports and exports
- Controllers for the HTTP surface and guards
- Entities or Prisma models for the actual nouns
- `main.ts` for global pipes, filters, prefix, versioning
- Config module for env validation
- Existing docs and ADRs, marked as claims until the code agrees

Where the code disagrees with a README, the code wins, and the disagreement is written down.

## What to write

Read [layout.md](layout.md) first. Draft the three context files using [the templates](../../../templates/). Fill only what you can point at. Mark unknowns as `Unknown — ask`, not as plausible fiction.

In `DOMAIN.md`, derive bounded contexts from module clusters and the nouns they own. A folder named `common`, `shared`, or `platform` is not a context. List what it actually contains and flag it if it has become a god module.

In `ARCHITECTURE.md`, record the tree the code actually has. Compare it to layout.md. A context that is not nested in a subdomain, an `@Entity` outside `infrastructure/persistence/`, an `index.ts` barrel, or a missing `public-api.ts` goes in Drift. Do not move files in this command. Also list fat controllers, `forwardRef`, `process.env` outside the config module, and entities returned from controllers. Point at files.

## Interview, briefly

After the draft, ask only the questions the code cannot answer:

- Who pays, and for what?
- What is the growth stage and the real constraint (compliance, team size, latency, tenancy)?
- Which of the drifted patterns are accepted exceptions?

Then update the files. Offer `audit` if the drift section is long.
