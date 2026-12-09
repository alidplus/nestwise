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

export function commandMarkdown(): string {
  return `---
description: ${brand.tagline}
---

The user invoked /${brand.command}. Read \`.opencode/skills/${brand.slug}/SKILL.md\` and follow it. If they did not name a sub-command, read \`reference/routing.md\` and show that menu. Do not invent context that BUSINESS.md, DOMAIN.md, and ARCHITECTURE.md do not contain.
`;
}
