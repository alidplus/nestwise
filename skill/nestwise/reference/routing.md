# Routing

If the first word after `/nestwise` is `how`, including `how to`, `how should I`, and `how do I`, you MUST follow [how.md](how.md). Do not show this menu. Never answer from general knowledge.

When the user invokes the skill with no command, show this menu and stop. Do not run a command for them.

```text
Nestwise

Foundation
  init      Interview and write BUSINESS.md, DOMAIN.md, ARCHITECTURE.md
  shape     Business idea or feature → contexts, modules, phased roadmap

Build
  plan      Feature → a change plan that respects the architecture
  scaffold  Build whatever the plan names, including a Dockerfile or compose file
  decide    Write an ADR

Review
  critique  Score the architecture against the business
  audit     P0–P3 technical findings

Change
  harden    A module, or a runtime target such as the container setup
  evolve    Business change → docs and a migration plan
  extract   Reverse-engineer context files from a NestJS repo
  document  Refresh ARCHITECTURE.md from the code

Learn
  how       Answer a question for this project. Do not edit files.

Checker
  check     npx nestwise check
  hooks     on | off | status
```

Pick from what is already true:

- No `BUSINESS.md`: offer `init`. If there is already a NestJS app, offer `extract` instead.
- Context files exist and the user described a new capability: offer `shape` when the boundary is unclear, `plan` when it is clear.
- The user pointed at existing code and asked if it is any good: `critique` for fit, `audit` for defects.
- The first word is `how` (`how to`, `how should I`, `how do I`): follow [how.md](how.md). Do not start the work. Do not answer from general knowledge.
- `init`, `shape`, `plan`, `scaffold`, `evolve`, and `extract` also follow [layout.md](layout.md). One skeleton at every stage. Do not flatten a context at MVP.
- `init`, `shape`, `plan`, `decide`, `critique`, and `how` also follow [modeling-questions.md](modeling-questions.md) and [model.md](model.md) as each command's reference says. Full DDD effort goes to the core. Do not invent an answer.
