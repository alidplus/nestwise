import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { Project } from 'ts-morph';
import { globby } from 'globby';
import chalk from 'chalk';
import { rules } from './rules/index.js';
import { isContextRule } from './rules/spec-rules.js';
import { normalizeConfig } from './config.js';
import { loadContextInputs } from './spec/load.js';
import type { CheckerConfig, Finding, Severity } from './types.js';

export interface CheckOptions {
  /** Project root. Defaults to cwd. */
  root?: string;
  /** Explicit files (absolute or relative to root). Skips the glob when set. */
  files?: string[];
  configPath?: string;
  format?: 'text' | 'json' | 'github';
  /** Do not print. Always returns findings. */
  quiet?: boolean;
}

export interface CheckResult {
  findings: Finding[];
  rulesRun: number;
  /**
   * Info lines that are not findings. They do not change the exit code.
   * Layout rules leave a note when `subdomains` is absent (pre-layout config).
   */
  notes: string[];
}

const SEVERITY_ORDER: Severity[] = ['P0', 'P1', 'P2', 'P3'];

export function listRules(): Array<{ id: string; name: string; severity: Severity; description: string }> {
  return rules.map((rule) => ({
    id: rule.id,
    name: rule.name,
    severity: rule.severity,
    description: rule.description,
  }));
}

export async function check(options: CheckOptions = {}): Promise<CheckResult> {
  const root = path.resolve(options.root ?? process.cwd());
  const config = loadConfig(root, options.configPath);
  const files = await collectFiles(root, options.files);

  const project = new Project({
    compilerOptions: {
      strict: true,
      skipLibCheck: true,
      noEmit: true,
    },
    skipAddingFilesFromTsConfig: true,
    skipFileDependencyResolution: true,
  });

  for (const file of files) {
    if (existsSync(file)) project.addSourceFileAtPath(file);
  }

  const findings: Finding[] = [];
  const activeRules = rules.filter((rule) => !config.disabledRules?.includes(rule.id));
  const fileRules = activeRules.filter((rule) => !isContextRule(rule));
  const contextRuleList = activeRules.filter(isContextRule);

  for (const sourceFile of project.getSourceFiles()) {
    const sourceText = sourceFile.getFullText();
    for (const rule of fileRules) {
      const found = rule.check(sourceFile, project, config);
      for (const finding of found) {
        const normalized: Finding = {
          ...finding,
          file: relativeFile(root, finding.file),
        };
        if (isIgnored(normalized, config)) continue;
        if (lineDisabled(sourceText, normalized.line, normalized.rule)) continue;
        findings.push(normalized);
      }
    }
  }

  const specText = new Map<string, string>();
  for (const input of loadContextInputs(root, config)) {
    for (const spec of input.specs) specText.set(relativeFile(root, spec.file), spec.text);
    for (const rule of contextRuleList) {
      for (const finding of rule.checkContext(input)) {
        const normalized: Finding = {
          ...finding,
          file: relativeFile(root, finding.file),
        };
        if (isIgnored(normalized, config)) continue;
        const sourceText = specText.get(normalized.file);
        if (sourceText && markdownDisabled(sourceText, normalized.line, normalized.rule)) continue;
        findings.push(normalized);
      }
    }
  }

  findings.sort((a, b) => {
    const sev = SEVERITY_ORDER.indexOf(a.severity) - SEVERITY_ORDER.indexOf(b.severity);
    if (sev !== 0) return sev;
    if (a.file !== b.file) return a.file.localeCompare(b.file);
    return (a.line ?? 0) - (b.line ?? 0);
  });

  const notes = layoutSkipNotes(config);

  if (!options.quiet) {
    printFindings(findings, options.format ?? 'text', notes);
  }

  return { findings, rulesRun: activeRules.length, notes };
}

const LAYOUT_SKIP_NOTE =
  'Layout rules skipped: this config has no subdomains key, so it is the pre-layout format. Add subdomains to turn them on. This note is not a finding.';

function layoutSkipNotes(config: CheckerConfig): string[] {
  if (config.subdomains !== undefined) return [];
  return [LAYOUT_SKIP_NOTE];
}

export function loadConfig(root: string, configPath?: string): CheckerConfig {
  const explicit = configPath ? path.resolve(root, configPath) : undefined;
  const candidates = [
    explicit,
    path.join(root, 'nestwise.config.json'),
    path.join(root, '.nestwise', 'config.json'),
  ].filter((p): p is string => Boolean(p));

  for (const candidate of candidates) {
    if (!existsSync(candidate)) continue;
    try {
      return normalizeConfig(JSON.parse(readFileSync(candidate, 'utf8')) as CheckerConfig);
    } catch {
      return {};
    }
  }

  const fromDoc = configFromArchitecture(root);
  if (fromDoc) return fromDoc;

  const pkgPath = path.join(root, 'package.json');
  if (existsSync(pkgPath)) {
    try {
      const pkg = JSON.parse(readFileSync(pkgPath, 'utf8')) as { nestwise?: CheckerConfig };
      if (pkg.nestwise) return normalizeConfig(pkg.nestwise);
    } catch {
      return {};
    }
  }

  return {};
}

function configFromArchitecture(root: string): CheckerConfig | undefined {
  const docPath = path.join(root, 'ARCHITECTURE.md');
  if (!existsSync(docPath)) return undefined;
  const text = readFileSync(docPath, 'utf8');
  const match = text.match(/```nestwise\s*\n([\s\S]*?)```/);
  if (!match) return undefined;
  try {
    return normalizeConfig(JSON.parse(match[1]) as CheckerConfig);
  } catch {
    return undefined;
  }
}

async function collectFiles(root: string, explicit?: string[]): Promise<string[]> {
  if (explicit && explicit.length > 0) {
    return explicit.map((file) => path.resolve(root, file)).filter((file) => file.endsWith('.ts'));
  }
  return globby(['**/*.ts', '!**/*.spec.ts', '!**/*.test.ts', '!**/node_modules/**', '!**/dist/**'], {
    cwd: root,
    absolute: true,
    gitignore: true,
  });
}

function relativeFile(root: string, file: string): string {
  const rel = path.relative(root, file);
  if (rel.startsWith('..')) return file.replace(/\\/g, '/');
  return rel.replace(/\\/g, '/');
}

function citesAdr(reason: string | undefined): boolean {
  if (!reason) return false;
  return /ADR|docs\/decisions/i.test(reason);
}

function isIgnored(finding: Finding, config: CheckerConfig): boolean {
  return (config.ignores ?? []).some((ignore) => {
    if (ignore.rule !== finding.rule && ignore.rule !== '*') return false;
    if (finding.rule === 'multi-aggregate-transaction' && !citesAdr(ignore.reason)) return false;
    if (!ignore.file) return true;
    return finding.file === ignore.file || finding.file.endsWith(ignore.file);
  });
}

function markdownDisabled(sourceText: string, line: number | undefined, ruleId: string): boolean {
  const header = sourceText.split('\n').slice(0, 40).join('\n');
  if (commentDisables(header, 'nestwise-disable-file', ruleId)) return true;
  if (!line) return false;
  const lines = sourceText.split('\n');
  const current = lines[line - 1] ?? '';
  const previous = lines[line - 2] ?? '';
  return (
    commentDisables(current, 'nestwise-disable', ruleId) ||
    commentDisables(previous, 'nestwise-disable', ruleId) ||
    commentDisables(current, 'nestwise-disable-next-line', ruleId) ||
    commentDisables(previous, 'nestwise-disable-next-line', ruleId)
  );
}

function commentDisables(text: string, directive: string, ruleId: string): boolean {
  const pattern = new RegExp(`<!--\\s*${directive}(?:\\s+([\\w-]+))?\\s*-->`, 'g');
  for (const match of text.matchAll(pattern)) {
    const named = match[1];
    if (!named || named === ruleId) return true;
  }
  return false;
}

function lineDisabled(sourceText: string, line: number | undefined, ruleId: string): boolean {
  const lines = sourceText.split('\n');
  const header = lines.slice(0, 8).join('\n');
  if (header.includes('nestwise-disable-file')) {
    if (header.includes(`nestwise-disable-file ${ruleId}`) || /nestwise-disable-file\s*$/m.test(header)) {
      return true;
    }
  }
  if (!line) return false;
  const current = lines[line - 1] ?? '';
  const previous = lines[line - 2] ?? '';
  return (
    current.includes(`nestwise-disable ${ruleId}`) ||
    previous.includes(`nestwise-disable ${ruleId}`) ||
    current.includes('nestwise-disable-next-line ' + ruleId) ||
    previous.includes('nestwise-disable-next-line ' + ruleId)
  );
}

function printFindings(findings: Finding[], format: 'text' | 'json' | 'github', notes: string[] = []): void {
  if (format === 'json') {
    console.log(JSON.stringify({ findings, count: findings.length, notes }, null, 2));
    return;
  }

  if (format === 'github') {
    for (const note of notes) {
      console.log(`::notice title=nestwise::${note}`);
    }
    for (const finding of findings) {
      const level = finding.severity === 'P0' || finding.severity === 'P1' ? 'error' : 'warning';
      const line = finding.line ?? 1;
      console.log(
        `::${level} file=${finding.file},line=${line},title=${finding.rule}::${finding.severity} ${finding.message}`,
      );
    }
    if (findings.length === 0) console.log('Nestwise check: no findings');
    return;
  }

  for (const note of notes) {
    console.log(chalk.gray(note));
  }

  if (findings.length === 0) {
    console.log(chalk.green('Nestwise check: no findings'));
    return;
  }

  console.log(chalk.bold(`\n${findings.length} Nestwise finding${findings.length === 1 ? '' : 's'}\n`));
  for (const severity of SEVERITY_ORDER) {
    const group = findings.filter((finding) => finding.severity === severity);
    if (group.length === 0) continue;
    const color = severity === 'P0' ? chalk.red : severity === 'P1' ? chalk.yellow : chalk.cyan;
    console.log(color.bold(`${severity} (${group.length})`));
    for (const finding of group) {
      console.log(`  ${chalk.gray(`${finding.file}:${finding.line ?? '?'}`)}  ${finding.rule}`);
      console.log(`  ${finding.message}`);
      if (finding.fix) console.log(chalk.gray(`  Fix: ${finding.fix}`));
      console.log();
    }
  }
}

export function exitCodeFor(findings: Finding[]): number {
  return findings.length > 0 ? 2 : 0;
}
