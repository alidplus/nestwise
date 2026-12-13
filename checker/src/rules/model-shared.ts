import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import type { SourceFile } from 'ts-morph';
import type { CheckerConfig, ContextConfig, ContextRelationship, Finding } from '../types.js';
import {
  contextEntries,
  layerOf,
  layoutEnabled,
  norm,
  ownerByPath,
  relFromSrc,
  resolveImport,
  trimPath,
  type LayerName,
} from './layout-shared.js';

export const DDD_PRESET = 'ddd';

const MONEY_TOKENS = new Set(['price', 'amount', 'total', 'fee', 'cost', 'balance']);

const IRREGULAR_PAST = new Set([
  'paid', 'sent', 'made', 'done', 'left', 'lost', 'won', 'built', 'bought', 'caught', 'taught',
  'sold', 'told', 'held', 'felt', 'kept', 'slept', 'meant', 'heard', 'said', 'led', 'fed', 'fled',
  'found', 'bound', 'spent', 'lent', 'met', 'read', 'run', 'come', 'gone', 'taken', 'given',
  'written', 'spoken', 'broken', 'chosen', 'frozen', 'driven', 'risen', 'fallen', 'begun',
  'shown', 'known', 'grown', 'drawn', 'worn', 'torn', 'sworn', 'born', 'laid', 'become',
]);

export function hit(
  rule: string,
  severity: Finding['severity'],
  file: string,
  message: string,
  fix: string,
  line?: number,
): Finding {
  return { rule, severity, file, line, message, fix };
}

export function hasDdd(ctx: ContextConfig | undefined): boolean {
  return ctx?.presets?.includes(DDD_PRESET) ?? false;
}

/** Owning context when model rules apply: v2 config, and this context lists `ddd`. */
export function dddContext(
  config: CheckerConfig,
  filePath: string,
): [string, ContextConfig] | undefined {
  if (!layoutEnabled(config)) return undefined;
  const owner = ownerByPath(contextEntries(config), filePath);
  if (!owner || !hasDdd(owner[1])) return undefined;
  return owner;
}

export function projectRootFromFile(filePath: string): string | undefined {
  const normalized = norm(filePath);
  const marker = normalized.lastIndexOf('/src/');
  if (marker < 0) return undefined;
  return normalized.slice(0, marker);
}

export function nameTokens(name: string): string[] {
  return name
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .split(/[^A-Za-z0-9]+/)
    .map((token) => token.toLowerCase())
    .filter(Boolean);
}

export function isMoneyName(name: string): boolean {
  return nameTokens(name).some((token) => MONEY_TOKENS.has(token));
}

const PRIMITIVE_TYPE = new Set(['number', 'string', 'null', 'undefined', 'Array', 'Readonly']);

export function isPlainNumberOrString(typeText: string | undefined): boolean {
  if (!typeText) return false;
  const ids = typeText.match(/[A-Za-z_][A-Za-z0-9_]*/g) ?? [];
  if (ids.length === 0 || !ids.every((id) => PRIMITIVE_TYPE.has(id))) return false;
  return ids.some((id) => id === 'number' || id === 'string');
}

export function isPlainString(typeText: string | undefined): boolean {
  if (!typeText) return false;
  const ids = typeText.match(/[A-Za-z_][A-Za-z0-9_]*/g) ?? [];
  if (ids.length === 0 || !ids.every((id) => PRIMITIVE_TYPE.has(id))) return false;
  return ids.some((id) => id === 'string') && ids.every((id) => id !== 'number');
}

export function isPastTense(word: string): boolean {
  const lower = word.toLowerCase();
  if (!lower) return false;
  if (IRREGULAR_PAST.has(lower)) return true;
  return lower.endsWith('ed');
}

export function lastToken(name: string): string {
  const tokens = nameTokens(name);
  return tokens[tokens.length - 1] ?? '';
}

export interface AggregateRef {
  context: string;
  name: string;
  orms: string[];
}

export function aggregateRefs(config: CheckerConfig): AggregateRef[] {
  const refs: AggregateRef[] = [];
  for (const [context, ctx] of contextEntries(config)) {
    for (const [name, spec] of Object.entries(ctx.aggregates ?? {})) {
      refs.push({ context, name, orms: spec.orm ?? [] });
    }
  }
  return refs;
}

export function contextAggregates(config: CheckerConfig, contextName: string): AggregateRef[] {
  return aggregateRefs(config).filter((ref) => ref.context === contextName);
}

export function repositorySubject(filePath: string): string | undefined {
  const base = path.posix.basename(norm(filePath)).replace(/\.ts$/, '');
  if (!base.endsWith('.repository')) return undefined;
  return base.replace(/\.repository$/, '').replace(/^typeorm-/, '');
}

export function sameAggregateName(subject: string, aggregateName: string): boolean {
  return subject.replace(/-/g, '').toLowerCase() === aggregateName.replace(/-/g, '').toLowerCase();
}

/** Layers that may import the upstream. `all` includes the context root. */
export function layersForRelationship(
  relationship: ContextRelationship,
): LayerName[] | 'all' | 'none' {
  switch (relationship) {
    case 'conformist':
    case 'shared-kernel':
    case 'open-host':
      return 'all';
    case 'customer-supplier':
      return ['application', 'infrastructure'];
    case 'anticorruption-layer':
      return ['infrastructure'];
    case 'separate-ways':
      return 'none';
    default:
      return 'all';
  }
}

export function layerAllowed(filePath: string, relationship: ContextRelationship): boolean {
  const allowed = layersForRelationship(relationship);
  if (allowed === 'all') return true;
  if (allowed === 'none') return false;
  const layer = layerOf(filePath);
  if (!layer) return false;
  return allowed.includes(layer);
}

export function targetContext(
  config: CheckerConfig,
  filePath: string,
  spec: string,
): [string, ContextConfig] | undefined {
  if (!spec.startsWith('.')) return undefined;
  const resolved = resolveImport(filePath, spec);
  return ownerByPath(contextEntries(config), resolved);
}

export function citesAdr(reason: string | undefined): boolean {
  if (!reason) return false;
  return /ADR|docs\/decisions/i.test(reason);
}

export function ignoredWithAdr(config: CheckerConfig, rule: string, filePath: string): boolean {
  const rel = relFromSrc(filePath) ?? norm(filePath);
  return (config.ignores ?? []).some((ignore) => {
    if (ignore.rule !== rule && ignore.rule !== '*') return false;
    if (!citesAdr(ignore.reason)) return false;
    if (!ignore.file) return true;
    return rel === ignore.file || rel.endsWith(ignore.file) || norm(filePath).endsWith(ignore.file);
  });
}

export function readGlossarySynonyms(config: CheckerConfig, filePath: string): string[] {
  const root = projectRootFromFile(filePath);
  if (!root) return [];
  const glossaryPath = path.join(root, config.glossary ?? 'DOMAIN.md');
  if (!existsSync(glossaryPath)) return [];
  const text = readFileSync(glossaryPath, 'utf8');
  return forbiddenSynonyms(text);
}

export function forbiddenSynonyms(markdown: string): string[] {
  const words: string[] = [];
  let column = -1;
  for (const line of markdown.split('\n')) {
    if (!line.trim().startsWith('|')) {
      column = -1;
      continue;
    }
    const cells = line.split('|').slice(1, -1).map((cell) => cell.trim());
    if (cells.length === 0) continue;
    if (cells.every((cell) => /^:?-+:?$/.test(cell))) continue;
    const header = cells.findIndex((cell) => cell.toLowerCase() === 'forbidden synonyms');
    if (header >= 0) {
      column = header;
      continue;
    }
    if (column < 0 || !cells[column]) continue;
    for (const part of cells[column].split(/[,;/]/)) {
      const word = part.trim().toLowerCase();
      if (word.length < 3 || word === 'none') continue;
      words.push(word);
    }
  }
  return [...new Set(words)];
}

export function textHasToken(text: string, word: string): boolean {
  return nameTokens(text).includes(word.toLowerCase());
}

/** True when a contract spec exists, false when the folder exists without one, undefined when the folder is absent. */
export function contractSpecStatus(root: string, contextPath: string): boolean | undefined {
  const dir = path.join(root, trimPath(contextPath));
  if (!existsSync(dir)) return undefined;
  return walkForContract(dir);
}

function walkForContract(dir: string): boolean {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (walkForContract(full)) return true;
      continue;
    }
    if (entry.name.endsWith('.contract.spec.ts')) return true;
  }
  return false;
}

export function domainProperties(sourceFile: SourceFile): Array<{ name: string; typeText?: string; line: number }> {
  const found: Array<{ name: string; typeText?: string; line: number }> = [];
  for (const cls of sourceFile.getClasses()) {
    for (const prop of cls.getProperties()) {
      found.push({
        name: prop.getName(),
        typeText: prop.getTypeNode()?.getText(),
        line: prop.getStartLineNumber(),
      });
    }
    for (const ctor of cls.getConstructors()) {
      for (const param of ctor.getParameters()) {
        found.push({
          name: param.getName(),
          typeText: param.getTypeNode()?.getText(),
          line: param.getStartLineNumber(),
        });
      }
    }
    for (const method of [...cls.getMethods(), ...cls.getStaticMethods()]) {
      for (const param of method.getParameters()) {
        found.push({
          name: param.getName(),
          typeText: param.getTypeNode()?.getText(),
          line: param.getStartLineNumber(),
        });
      }
    }
  }
  return found;
}
