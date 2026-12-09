# Nestwise

Nestwise turns a business idea into a NestJS architecture, then leaves that plan in the repo so later coding agents follow it. Context files hold the business, the domain, and the module rules. A deterministic checker blocks the usual slop. The default shape is a modular monolith on NestJS 11 with TypeORM, and CQRS or microservices only with an ADR.

**Documentation: [https://alidplus.github.io/nestwise/](https://alidplus.github.io/nestwise/)**

## Install

In the NestJS app the agent will edit:

```bash
npx nestwise install
```

That copies the skill for the tools it finds (Cursor, Claude Code, Codex, Copilot, Gemini CLI, OpenCode, Grok Build) and wires a hook that prints findings without failing the edit. Other install paths: [skills.sh, the Claude plugin, and a paste-in prompt](https://alidplus.github.io/nestwise/install.html).

Until this package is on npm, clone the repo, run `npm install` and `npm run build`, then `node checker/dist/cli.js`.

## Quick start

```bash
npx nestwise init --templates
npx nestwise check
```

Then, in the agent, `/nestwise shape` fills the business into bounded contexts. The worked result is [Atelier](https://alidplus.github.io/nestwise/example.html), a multi-tenant B2B app under `examples/atelier` that passes `nestwise check`.

## Commands

| Command | Does |
|---|---|
| `/nestwise init` | Interview and write `BUSINESS.md`, `DOMAIN.md`, `ARCHITECTURE.md`. |
| `/nestwise shape` | Idea to contexts, modules, and a phased roadmap. |
| `/nestwise plan` | A feature change that stays inside the architecture. |
| `/nestwise scaffold` | Module, DTOs, repository, controller, and an invariant test. |
| `npx nestwise check` | AST rules. Exit 2 when CI should fail. |
| `npx nestwise hooks on` | Print the same findings after edits. The hook exits 0. |

Every command, with inputs and examples: [Commands](https://alidplus.github.io/nestwise/commands.html).

Context files and their fields: [Context](https://alidplus.github.io/nestwise/context.html).
Each checker rule: [Checker](https://alidplus.github.io/nestwise/checker.html).
Hooks, CI, defaults, and the repo layout: [Hooks](https://alidplus.github.io/nestwise/hooks.html), [CI](https://alidplus.github.io/nestwise/ci.html), [Defaults](https://alidplus.github.io/nestwise/philosophy.html), [Project](https://alidplus.github.io/nestwise/project.html).
Troubleshooting: [FAQ](https://alidplus.github.io/nestwise/faq.html).

## License

MIT. See [LICENSE](LICENSE).
