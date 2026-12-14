# Document

Refresh `ARCHITECTURE.md` from the current code so later sessions stop following a stale map.

## When to use

- Modules were added or renamed since `ARCHITECTURE.md` was written
- `extract` already captured the business, and only the technical map is wrong
- The user asks "what is the architecture now?"

## Steps

1. Read the current `ARCHITECTURE.md` and `nestwise.config.json`.
2. Walk `*.module.ts`, `main.ts`, the config module, and the persistence setup.
3. Update the Layout section, the dependency rules, the persistence choice, the validation setup, and the testing commands so a new agent can follow them without reading the whole repo. Read [layout.md](layout.md) and put differences from that skeleton in Drift. Do not describe a flat context as the target layout. Do not invent a subdomain type, an aggregate card, or a glossary code name the code and the existing docs do not support. Unknowns go in Open Questions with the assumed default.
4. Update the `nestwise` fence (or `nestwise.config.json`) so `contexts`, `mayImport` or `dependsOn`, and `shared` match the imports you are willing to allow. Keep `subdomains`, `presets`, `specPrefix`, `specs`, `aggregates`, and `layout` that are already true. Do not drop `presets` on a core context. Do not drop `specs` or `specPrefix` from a core context that has them. Do not silently bless a cycle. If the code imports something the boundary should forbid, list it under Drift and leave the config strict. `separate-ways` allows no import.
5. Add ADRs only for decisions you can see were deliberate (a comment, a docs file, a wrapper with a single implementation). Do not invent rationale.

## Output

Write the file. Then give a short changelog: what the doc now says that it did not, and which drift items are still true in the code. Do not refactor in this command.
