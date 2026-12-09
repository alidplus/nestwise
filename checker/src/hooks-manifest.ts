import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { loadBrand } from './brand.js';
import type { Provider } from './providers.js';

const brand = loadBrand();

function script(skillDir: string): string {
  return `${skillDir}/${brand.slug}/scripts/hook.mjs`;
}

function commandFor(skillDir: string): string {
  const file = script(skillDir);
  return `[ ! -f "${file}" ] || node "${file}"`;
}

export function enableHooks(cwd: string, providers: Provider[]): string[] {
  const written: string[] = [];
  for (const provider of providers) {
    const file = hookFile(cwd, provider.id);
    if (!file) continue;
    const command = commandFor(provider.projectSkillDir);
    writeHook(file, provider.id, command);
    written.push(file);
  }
  return written;
}

export function disableHooks(cwd: string, providers: Provider[]): string[] {
  const touched: string[] = [];
  for (const provider of providers) {
    const file = hookFile(cwd, provider.id);
    if (!file || !existsSync(file)) continue;
    if (stripHook(file, provider.id)) touched.push(file);
  }
  return touched;
}

export function hookStatus(cwd: string, providers: Provider[]): Array<{ id: string; skill: boolean; hook: boolean; file: string | null }> {
  return providers.map((provider) => {
    const file = hookFile(cwd, provider.id);
    const skill = existsSync(path.join(cwd, provider.projectSkillDir, brand.slug, 'SKILL.md'));
    const hook = Boolean(file && existsSync(file) && readFileSync(file, 'utf8').includes(`skills/${brand.slug}/scripts/hook.mjs`));
    return { id: provider.id, skill, hook, file };
  });
}

function hookFile(cwd: string, id: string): string | null {
  switch (id) {
    case 'claude':
      return path.join(cwd, '.claude', 'settings.local.json');
    case 'cursor':
      return path.join(cwd, '.cursor', 'hooks.json');
    case 'codex':
      return path.join(cwd, '.codex', 'hooks.json');
    case 'copilot':
      return path.join(cwd, '.github', 'hooks', `${brand.slug}.json`);
    case 'gemini':
      return path.join(cwd, '.gemini', 'settings.json');
    case 'grok':
      return path.join(cwd, '.grok', 'hooks', `${brand.slug}.json`);
    default:
      return null;
  }
}

function writeHook(file: string, id: string, command: string): void {
  mkdirSync(path.dirname(file), { recursive: true });
  const current = existsSync(file) ? readJson(file) : {};
  const next = id === 'cursor' || id === 'copilot' ? cursorShape(current, command) : claudeShape(current, command);
  writeFileSync(file, JSON.stringify(next, null, 2) + '\n');
}

function cursorShape(current: Record<string, unknown>, command: string): Record<string, unknown> {
  const hooks = asRecord(current.hooks);
  const list = asArray(hooks.postToolUse).filter((entry) => !isOurs(entry));
  list.push({ command, matcher: 'Write|StrReplace|Edit', timeout: 30 });
  return { ...current, version: 1, hooks: { ...hooks, postToolUse: list } };
}

function claudeShape(current: Record<string, unknown>, command: string): Record<string, unknown> {
  const hooks = asRecord(current.hooks);
  const post = asArray(hooks.PostToolUse).filter((entry) => !isOurs(entry));
  const stop = asArray(hooks.Stop).filter((entry) => !isOurs(entry));
  post.push({
    matcher: 'Edit|Write|MultiEdit',
    hooks: [{ type: 'command', command, timeout: 30, statusMessage: 'Checking NestJS changes' }],
  });
  stop.push({
    hooks: [{ type: 'command', command, timeout: 30, statusMessage: 'Nestwise check' }],
  });
  return { ...current, hooks: { ...hooks, PostToolUse: post, Stop: stop } };
}

function stripHook(file: string, id: string): boolean {
  const current = readJson(file);
  const hooks = asRecord(current.hooks);
  const before = JSON.stringify(hooks);
  if (id === 'cursor' || id === 'copilot') {
    hooks.postToolUse = asArray(hooks.postToolUse).filter((entry) => !isOurs(entry));
  } else {
    hooks.PostToolUse = asArray(hooks.PostToolUse).filter((entry) => !isOurs(entry));
    hooks.Stop = asArray(hooks.Stop).filter((entry) => !isOurs(entry));
  }
  if (JSON.stringify(hooks) === before) return false;
  writeFileSync(file, JSON.stringify({ ...current, hooks }, null, 2) + '\n');
  return true;
}

function isOurs(entry: unknown): boolean {
  return JSON.stringify(entry).includes(`skills/${brand.slug}/scripts/hook.mjs`);
}

function readJson(file: string): Record<string, unknown> {
  try {
    const parsed = JSON.parse(readFileSync(file, 'utf8')) as unknown;
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? { ...(value as Record<string, unknown>) } : {};
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? [...value] : [];
}
