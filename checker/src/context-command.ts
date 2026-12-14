import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { loadConfig } from './index.js';
import { loadContextInputs } from './spec/load.js';

const FILES = ['BUSINESS.md', 'DOMAIN.md', 'ARCHITECTURE.md'] as const;

export function contextReport(cwd: string): string {
  const lines = ['Nestwise context. Read these before architecture or backend edits.', ''];
  let missing = false;
  for (const file of FILES) {
    const full = path.join(cwd, file);
    if (!existsSync(full)) {
      missing = true;
      lines.push(`- ${file}: missing`);
      continue;
    }
    const headings = readFileSync(full, 'utf8')
      .split('\n')
      .filter((line) => line.startsWith('## '))
      .map((line) => line.replace(/^## /, ''));
    lines.push(`- ${file}: ${headings.join(' · ') || 'present'}`);
  }
  const decisions = path.join(cwd, 'docs', 'decisions');
  lines.push(`- docs/decisions: ${existsSync(decisions) ? 'present' : 'none yet'}`);
  lines.push(...specStatusLines(cwd));
  lines.push('');
  if (missing) {
    lines.push('Missing context. Run /nestwise init (or /nestwise extract on an existing NestJS app). Do not invent the business.');
  } else {
    lines.push('Follow ARCHITECTURE.md and reference/quality-floor.md. Record a departure as an ADR.');
  }
  return lines.join('\n');
}

function specStatusLines(cwd: string): string[] {
  const inputs = loadContextInputs(cwd, loadConfig(cwd));
  if (inputs.length === 0) return [];
  const lines: string[] = [];
  for (const input of inputs) {
    if (input.specs.length === 0) {
      lines.push(`- specs ${input.contextName}: none yet`);
      continue;
    }
    for (const spec of input.specs) {
      const relative = path.relative(cwd, spec.file).split(path.sep).join('/');
      const status = spec.frontMatter?.status ?? 'unreadable';
      const version = spec.frontMatter?.version;
      const updated = spec.frontMatter?.updated;
      const detail = [version !== undefined ? `v${version}` : '', updated ? `updated ${updated}` : '']
        .filter(Boolean)
        .join(' ');
      lines.push(`- specs ${relative}: ${status}${detail ? ` ${detail}` : ''}`);
    }
  }
  return lines;
}
