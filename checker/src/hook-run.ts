import { existsSync } from 'node:fs';
import path from 'node:path';
import { check } from './index.js';

export async function runHook(stdin: string, cwd: string): Promise<string> {
  let payload: unknown = {};
  const trimmed = stdin.trim();
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      payload = JSON.parse(trimmed);
    } catch {
      payload = {};
    }
  }

  const files = [...collectPaths(payload)]
    .map((file) => path.resolve(cwd, file))
    .filter((file) => existsSync(file) && file.endsWith('.ts') && !file.endsWith('.spec.ts') && !file.endsWith('.d.ts'));

  if (files.length === 0) return '';

  const { findings } = await check({ root: cwd, files, quiet: true });
  if (findings.length === 0) return '';

  const lines = [`Nestwise check: ${findings.length} finding${findings.length === 1 ? '' : 's'}`];
  for (const finding of findings) {
    lines.push(`${finding.severity} ${finding.rule} ${finding.file}:${finding.line ?? '?'}`);
    lines.push(`  ${finding.message}`);
    if (finding.fix) lines.push(`  Fix: ${finding.fix}`);
  }
  lines.push('Fix P0 and P1 before treating the edit as done.');
  return lines.join('\n') + '\n';
}

function collectPaths(value: unknown, out = new Set<string>()): Set<string> {
  if (typeof value === 'string') {
    consider(value, out);
    return out;
  }
  if (Array.isArray(value)) {
    for (const item of value) collectPaths(item, out);
    return out;
  }
  if (value && typeof value === 'object') {
    for (const item of Object.values(value)) collectPaths(item, out);
  }
  return out;
}

function consider(value: string, out: Set<string>): void {
  if (value.length > 400 || value.includes('\n') || value.includes(' ')) return;
  if (value.endsWith('.ts') || value.endsWith('.tsx')) out.add(value);
}
