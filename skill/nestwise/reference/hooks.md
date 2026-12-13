# Hooks

`/nestwise hooks <on|off|status>` turns the deterministic checker on for this project so findings come back while an agent edits.

## What it does

`on` writes a PostToolUse (and, where the tool has it, Stop) hook that runs `scripts/hook.mjs` from the installed skill. The hook reads the tool payload, finds the TypeScript files just written, and runs the same rules as `npx nestwise check`. Findings are printed for the agent. A clean edit prints nothing. The hook exits 0 so a checker bug cannot block the edit.

The hook does not see chat. It cannot tell `/nestwise how` from any other edit. In Cursor, `/nestwise` is `.cursor/commands/nestwise.md`, and `.cursor/rules/nestwise.mdc` repeats the same dispatch. Both are written by `nestwise install` and `nestwise update`.

`off` removes hook entries whose command points at `skills/nestwise/scripts/hook.mjs`. Other hooks in the file stay.

`status` reports, per installed tool, whether the skill folder and the hook entry exist.

## Harnesses

| Tool | Skill | Hook manifest |
|---|---|---|
| Claude Code | `.claude/skills/nestwise` | `.claude/settings.local.json` |
| Cursor | `.cursor/skills/nestwise` | `.cursor/hooks.json` |
| Codex | `.agents/skills/nestwise` | `.codex/hooks.json` |
| GitHub Copilot | `.github/skills/nestwise` | `.github/hooks/nestwise.json` |
| Gemini CLI | `.gemini/skills/nestwise` | `.gemini/settings.json` |
| Grok Build | `.grok/skills/nestwise` | `.grok/hooks/nestwise.json` |
| OpenCode | `.opencode/skills/nestwise` | command file only |

Codex may ask you to approve the project hook under `/hooks`. Grok Build runs it after `/hooks-trust` or `--trust`. Cursor needs hooks enabled in settings.

## Ignores

Prefer fixing the finding. To waive one line, put this on the previous line:

```ts
// nestwise-disable-next-line sql-injection
```

To waive a rule for a file, put `// nestwise-disable-file sql-injection` in the first lines. To waive a rule for the whole project, add it to `disabledRules` in `nestwise.config.json` with a reason in an ADR, not as a habit.

## CI

The hook is not a substitute for CI. The GitHub Action example is `examples/github/nestwise-check.yml`.
