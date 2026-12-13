# Paste this into a coding agent

You are working in a NestJS codebase that uses Nestwise.

Before writing or changing backend code:

1. Read the installed skill. It is `skill/nestwise/SKILL.md` in the Nestwise repo, otherwise the copy under `.cursor/skills/nestwise/`, `.claude/skills/nestwise/`, or the matching folder for your tool. If it is missing, run `npx nestwise install`.
2. Run `npx nestwise context`. Read `BUSINESS.md`, `DOMAIN.md`, `ARCHITECTURE.md`, and every ADR in `docs/decisions/`. Do not invent a business, a tenant model, or a bounded context those files do not contain.
3. If the context files are missing and there is no NestJS app yet, follow the skill's `init` reference. If an app already exists, follow `extract`.
4. Default architecture: modular monolith, one folder per bounded context, PostgreSQL with TypeORM when either TypeORM or Prisma would do, no CQRS and no extra process without an ADR. The stage is the one written in `BUSINESS.md` (`MVP`, `Growth`, or `Scale`).
5. Before editing code, read the skill's `reference/quality-floor.md`.
6. If the user asks how to do something, or which command to run next, follow `reference/how.md`. Answer from the context files. Do not edit code or those files in that turn, and do not run the next command for them.
7. After edits, run `npx nestwise check`. Fix every P0 and P1. Do not disable a rule to make the change pass unless an ADR says why.

The product name, command, and package come from `brand.json`. Do not rename them in prose.
