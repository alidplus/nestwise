import path from 'node:path';
import type { Project, SourceFile } from 'ts-morph';
import type { CheckerConfig, SubdomainType } from '../types.js';

const LAYER_NAMES = ['domain', 'application', 'infrastructure', 'presentation'] as const;
export type LayerName = (typeof LAYER_NAMES)[number];

const SUBDOMAIN_TYPES = new Set<SubdomainType>(['core', 'supporting', 'generic']);

const DOMAIN_FORBIDDEN = [
  /^@nestjs\//,
  /^typeorm(\/|$)/,
  /^class-validator$/,
  /^class-transformer$/,
  /^zod$/,
  /^joi$/,
  /^yup$/,
];

export function layoutEnabled(config: CheckerConfig): boolean {
  return config.subdomains !== undefined;
}

export function norm(filePath: string): string {
  return filePath.replace(/\\/g, '/');
}

export function trimPath(filePath: string): string {
  return norm(filePath).replace(/^\.\//, '').replace(/\/$/, '');
}

/** Path from `src/` downward, or undefined when the file is outside `src/`. */
export function relFromSrc(filePath: string): string | undefined {
  const normalized = norm(filePath);
  const marker = normalized.lastIndexOf('/src/');
  if (marker >= 0) return normalized.slice(marker + 1);
  if (normalized === 'src' || normalized.startsWith('src/')) return normalized;
  return undefined;
}

export function matchesPrefix(filePath: string, prefix: string): boolean {
  const file = norm(filePath);
  const needle = trimPath(prefix);
  if (!needle) return false;
  return file.includes(`/${needle}/`) || file.endsWith(`/${needle}`) || file === needle;
}

export function platformPath(config: CheckerConfig): string {
  return trimPath(config.layout?.platform ?? 'src/platform');
}

export function sharedKernelPath(config: CheckerConfig): string {
  return trimPath(config.layout?.sharedKernel ?? 'src/shared-kernel');
}

export function publicApiFile(config: CheckerConfig): string {
  return config.layout?.publicApiFile ?? 'public-api.ts';
}

export function maxFilesPerFolder(config: CheckerConfig): number {
  return config.layout?.maxFilesPerFolder ?? 12;
}

export function isTestFile(filePath: string): boolean {
  const base = path.posix.basename(norm(filePath));
  return base.endsWith('.spec.ts') || base.endsWith('.test.ts') || base.endsWith('.d.ts');
}

export function layerOf(filePath: string): LayerName | undefined {
  const rel = relFromSrc(filePath) ?? norm(filePath);
  let found: LayerName | undefined;
  for (const part of rel.split('/')) {
    if ((LAYER_NAMES as readonly string[]).includes(part)) found = part as LayerName;
  }
  return found;
}

export function resolveImport(filePath: string, spec: string): string {
  return path.posix.normalize(path.posix.join(path.posix.dirname(norm(filePath)), spec));
}

export function isDomainForbiddenPackage(spec: string): boolean {
  return DOMAIN_FORBIDDEN.some((pattern) => pattern.test(spec));
}

export function isNestOrOrm(spec: string): boolean {
  return /^@nestjs\//.test(spec) || /^typeorm(\/|$)/.test(spec);
}

export function allowsOrmEntity(filePath: string, config: CheckerConfig): boolean {
  const normalized = norm(filePath);
  if (normalized.includes('/infrastructure/persistence/')) return true;
  const database = `${platformPath(config)}/database`;
  return matchesPrefix(normalized, database);
}

export function isPublicApiImport(resolved: string, config: CheckerConfig): boolean {
  const name = publicApiFile(config);
  const stem = name.replace(/\.ts$/, '');
  return resolved.endsWith(`/${name}`) || resolved.endsWith(`/${stem}`);
}

export function isValidSubdomainType(type: unknown): type is SubdomainType {
  return typeof type === 'string' && SUBDOMAIN_TYPES.has(type as SubdomainType);
}

export function subdomainEntries(config: CheckerConfig): Array<[string, { type: SubdomainType; path: string }]> {
  return Object.entries(config.subdomains ?? {});
}

export function contextEntries(config: CheckerConfig) {
  return Object.entries(config.contexts ?? {});
}

export function ownerByPath<T extends { path: string }>(
  entries: Array<[string, T]>,
  filePath: string,
): [string, T] | undefined {
  return entries
    .filter(([, entry]) => matchesPrefix(filePath, entry.path))
    .sort((a, b) => trimPath(b[1].path).length - trimPath(a[1].path).length)[0];
}

export function isFirstMatch(sourceFile: SourceFile, project: Project, pred: (filePath: string) => boolean): boolean {
  const here = norm(sourceFile.getFilePath());
  const files = project
    .getSourceFiles()
    .map((file) => norm(file.getFilePath()))
    .filter(pred)
    .sort();
  return files[0] === here;
}

export function strictNested(parent: string, child: string): boolean {
  const root = trimPath(parent);
  const nested = trimPath(child);
  return nested.startsWith(`${root}/`) && nested.length > root.length + 1;
}

export function allowedTopLevel(top: string, config: CheckerConfig): boolean {
  if (top === 'main.ts' || top === 'app.module.ts') return true;
  const names = new Set<string>([
    path.posix.basename(platformPath(config)),
    path.posix.basename(sharedKernelPath(config)),
  ]);
  for (const [, subdomain] of subdomainEntries(config)) {
    names.add(path.posix.basename(trimPath(subdomain.path)));
  }
  return names.has(top);
}
