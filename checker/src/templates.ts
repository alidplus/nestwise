import { cpSync, existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { packageRoot } from './brand.js';

const FILES = [
  'BUSINESS.md',
  'DOMAIN.md',
  'ARCHITECTURE.md',
  'nestwise.config.json',
  'docs/decisions/0000-template.md',
];

export function copyTemplates(cwd: string, source = path.join(packageRoot(), 'templates')): string[] {
  const written: string[] = [];
  for (const file of FILES) {
    const from = path.join(source, file);
    const to = path.join(cwd, file);
    if (!existsSync(from)) continue;
    if (existsSync(to)) {
      written.push(`${file} (kept existing)`);
      continue;
    }
    mkdirSync(path.dirname(to), { recursive: true });
    cpSync(from, to);
    written.push(file);
  }
  return written;
}
