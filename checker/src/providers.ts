import { existsSync } from 'node:fs';
import path from 'node:path';
import { loadBrand } from './brand.js';

export interface Provider {
  id: string;
  label: string;
  /** Project-relative directory that contains one folder per skill. */
  projectSkillDir: string;
  /** Marker directories that mean this tool is in use. */
  markers: string[];
  globalSkillDir: (home: string) => string;
  /** Extra file to write so the tool exposes /nestwise. */
  commandFile?: string;
  /** Project rule that dispatches /nestwise even when the skill is not auto-selected. */
  ruleFile?: string;
}

const brand = loadBrand();

export const PROVIDERS: Provider[] = [
  {
    id: 'claude',
    label: 'Claude Code',
    projectSkillDir: '.claude/skills',
    markers: ['.claude'],
    globalSkillDir: (home) => path.join(home, '.claude', 'skills'),
  },
  {
    id: 'cursor',
    label: 'Cursor',
    projectSkillDir: '.cursor/skills',
    markers: ['.cursor'],
    globalSkillDir: (home) => path.join(home, '.cursor', 'skills'),
    commandFile: '.cursor/commands/nestwise.md',
    ruleFile: '.cursor/rules/nestwise.mdc',
  },
  {
    id: 'codex',
    label: 'Codex CLI',
    projectSkillDir: '.agents/skills',
    markers: ['.agents', '.codex'],
    globalSkillDir: (home) => path.join(home, '.agents', 'skills'),
  },
  {
    id: 'copilot',
    label: 'GitHub Copilot',
    projectSkillDir: '.github/skills',
    markers: ['.github'],
    globalSkillDir: (home) => path.join(home, '.copilot', 'skills'),
  },
  {
    id: 'gemini',
    label: 'Gemini CLI',
    projectSkillDir: '.gemini/skills',
    markers: ['.gemini'],
    globalSkillDir: (home) => path.join(home, '.gemini', 'skills'),
  },
  {
    id: 'opencode',
    label: 'OpenCode',
    projectSkillDir: '.opencode/skills',
    markers: ['.opencode'],
    globalSkillDir: (home) => path.join(home, '.config', 'opencode', 'skills'),
    commandFile: '.opencode/commands/nestwise.md',
  },
  {
    id: 'grok',
    label: 'Grok Build',
    projectSkillDir: '.grok/skills',
    markers: ['.grok'],
    globalSkillDir: (home) => path.join(home, '.grok', 'skills'),
  },
];

export function providerById(id: string): Provider {
  const found = PROVIDERS.find((provider) => provider.id === id);
  if (!found) {
    throw new Error(`Unknown provider "${id}". Known: ${PROVIDERS.map((provider) => provider.id).join(', ')}`);
  }
  return found;
}

export function detectProviders(cwd: string): Provider[] {
  return PROVIDERS.filter((provider) =>
    provider.markers.some((marker) => existsSync(path.join(cwd, marker))),
  );
}

export function commandMarkdown(provider: Provider): string {
  const skill = `\`${provider.projectSkillDir}/${brand.slug}/SKILL.md\``;
  return `---
description: ${brand.tagline} If the first word after /${brand.command} is how, follow reference/how.md. Never answer from general knowledge.
---

The user invoked /${brand.command}. Read ${skill} and follow it before you answer.

The first word after /${brand.command} is the command. \`how to ...\`, \`how should I ...\`, and \`how do I ...\` all start with \`how\`.

- If that first word is \`how\`, you MUST open \`reference/how.md\` next to the skill and follow it. Never answer from general knowledge. Never write a generic tutorial or dump code.
- If there is no word after /${brand.command}, open \`reference/routing.md\` and show that menu. Stop.
- If the first word is another command in the skill's table, open that command's reference and follow it.

Do not invent context that BUSINESS.md, DOMAIN.md, and ARCHITECTURE.md do not contain.
`;
}

export function ruleMarkdown(provider: Provider): string {
  const root = `${provider.projectSkillDir}/${brand.slug}`;
  return `---
description: Dispatch /${brand.command}. If the first word is how, follow reference/how.md and never answer from general knowledge.
alwaysApply: true
---

Apply this only when the user message starts with \`/${brand.command}\`. Otherwise ignore it.

The first word after \`/${brand.command}\` is the command. \`how to ...\`, \`how should I ...\`, and \`how do I ...\` all start with \`how\`.

If that first word is \`how\`, you MUST open \`${root}/reference/how.md\` and follow it. Never answer from general knowledge. Never write a generic tutorial or dump code. Do not edit files in that turn.

If there is no word after \`/${brand.command}\`, open \`${root}/reference/routing.md\` and show that menu. Stop.

Any other first word: open \`${root}/SKILL.md\` and follow that command's reference.
`;
}
