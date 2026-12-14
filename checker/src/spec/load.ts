import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import type { CheckerConfig, ContextConfig } from '../types.js';
import { contextEntries, layoutEnabled, trimPath } from '../rules/layout-shared.js';
import { SPECS_PRESET } from '../init-project.js';
import { parseSpec, type SpecDocument } from './parse.js';
import { defaultSpecPrefix, normalizeSpecPrefix } from './prefix.js';

export const SPEC_LAYERS = ['domain', 'application', 'infrastructure', 'presentation'] as const;
export const DEFAULT_SPEC_PATH = 'specs';
export const DEFAULT_SPEC_WATCH = ['domain', 'application', 'presentation'] as const;
export const DEFAULT_STALE_AFTER_COMMITS = 5;

export interface SpecsSettings {
  path: string;
  watch: string[];
  staleAfterCommits: number;
}

export interface ContextTestFile {
  /** Absolute path. */
  file: string;
  text: string;
}

export interface ContextCheckInput {
  root: string;
  contextName: string;
  context: ContextConfig;
  config: CheckerConfig;
  /** Absolute specs directory, whether or not it exists. */
  specDir: string;
  /** Configured prefix when it is valid. Unset when `specPrefix` is present but not 2 to 5 letters. */
  specPrefix?: string;
  /** What an omitted `specPrefix` would be. Used when the context did not set one. */
  defaultPrefix: string;
  specs: SpecDocument[];
  /** Unit, integration, contract, and e2e tests for this context. Later rules read these. */
  testFiles: ContextTestFile[];
}

export function specsSettings(config: CheckerConfig): SpecsSettings {
  const requested = config.specs?.path;
  const pathValue = typeof requested === 'string' && requested.trim() ? requested.trim() : DEFAULT_SPEC_PATH;
  const watch = validWatch(config.specs?.watch) ?? [...DEFAULT_SPEC_WATCH];
  const stale = config.specs?.staleAfterCommits;
  const staleAfterCommits =
    typeof stale === 'number' && Number.isInteger(stale) && stale >= 1 ? stale : DEFAULT_STALE_AFTER_COMMITS;
  return { path: pathValue, watch, staleAfterCommits };
}

export function validWatch(watch: unknown): string[] | undefined {
  if (!Array.isArray(watch) || watch.length === 0) return undefined;
  if (watch.some((layer) => typeof layer !== 'string' || !(SPEC_LAYERS as readonly string[]).includes(layer))) {
    return undefined;
  }
  return [...watch];
}

export function resolveSpecDir(root: string, contextName: string, ctx: ContextConfig, config: CheckerConfig): string {
  const pattern = specsSettings(config).path;
  if (pattern.includes('{subdomain}') || pattern.includes('{context}')) {
    const expanded = pattern
      .replaceAll('{subdomain}', ctx.subdomain ?? '')
      .replaceAll('{context}', contextName);
    return path.join(root, expanded);
  }
  return path.join(root, trimPath(ctx.path), pattern);
}

export function loadContextInputs(root: string, config: CheckerConfig): ContextCheckInput[] {
  if (!layoutEnabled(config)) return [];
  const inputs: ContextCheckInput[] = [];
  for (const [name, ctx] of contextEntries(config)) {
    if (!ctx.presets?.includes(SPECS_PRESET)) continue;
    inputs.push(loadContextInput(root, name, ctx, config));
  }
  return inputs;
}

export function loadContextInput(
  root: string,
  contextName: string,
  ctx: ContextConfig,
  config: CheckerConfig,
): ContextCheckInput {
  const specDir = resolveSpecDir(root, contextName, ctx, config);
  const specs = walkFiles(specDir, (name) => name.endsWith('.md')).map((file) =>
    parseSpec(file, readFileSync(file, 'utf8')),
  );
  const seen = new Set<string>();
  const testFiles = [
    ...walkFiles(path.join(root, trimPath(ctx.path)), isTestName),
    ...walkFiles(path.join(root, 'test', 'e2e', contextName), isTestName),
  ]
    .filter((file) => {
      if (seen.has(file)) return false;
      seen.add(file);
      return true;
    })
    .map((file) => ({ file, text: readFileSync(file, 'utf8') }));
  return {
    root,
    contextName,
    context: ctx,
    config,
    specDir,
    specPrefix: normalizeSpecPrefix(ctx.specPrefix),
    defaultPrefix: defaultSpecPrefix(contextName),
    specs,
    testFiles,
  };
}

function isTestName(name: string): boolean {
  return (
    name.endsWith('.spec.ts') ||
    name.endsWith('.int-spec.ts') ||
    name.endsWith('.e2e-spec.ts') ||
    name.endsWith('.test.ts')
  );
}

function walkFiles(dir: string, accept: (name: string) => boolean): string[] {
  if (!existsSync(dir)) return [];
  const found: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'dist') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) found.push(...walkFiles(full, accept));
    else if (entry.isFile() && accept(entry.name)) found.push(full);
  }
  return found.sort();
}
