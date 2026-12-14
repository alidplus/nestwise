import type { CheckerConfig } from '../types.js';
import { SPECS_PRESET } from '../init-project.js';
import { validWatch } from './load.js';
import { effectiveSpecPrefix, explicitPrefixIssue } from './prefix.js';

export interface SpecIssue {
  context?: string;
  message: string;
}

/** Problems in the top-level `specs` block. An omitted block uses defaults and is valid. */
export function specsBlockProblems(config: CheckerConfig): string[] {
  if (!config.specs) return [];
  const problems: string[] = [];
  const { path: specPath, watch, staleAfterCommits } = config.specs;
  if (specPath !== undefined && (typeof specPath !== 'string' || !specPath.trim())) {
    problems.push('specs.path must be a non-empty path.');
  }
  if (watch !== undefined && !validWatch(watch)) {
    problems.push('specs.watch must list layer names: domain, application, infrastructure, presentation.');
  }
  if (
    staleAfterCommits !== undefined &&
    (typeof staleAfterCommits !== 'number' || !Number.isInteger(staleAfterCommits) || staleAfterCommits < 1)
  ) {
    problems.push('specs.staleAfterCommits must be an integer of 1 or more.');
  }
  return problems;
}

/**
 * `specPrefix` shape, and uniqueness among contexts that list the `specs` preset.
 * A core context may omit the preset. That is not an error.
 */
export function validateSpecs(config: CheckerConfig): SpecIssue[] {
  const issues: SpecIssue[] = specsBlockProblems(config).map((message) => ({ message }));
  const seen = new Map<string, string>();
  for (const [name, ctx] of Object.entries(config.contexts ?? {})) {
    const shape = explicitPrefixIssue(ctx.specPrefix);
    if (shape) issues.push({ context: name, message: shape });
    if (!ctx.presets?.includes(SPECS_PRESET) || shape) continue;
    const prefix = effectiveSpecPrefix(name, ctx.specPrefix);
    const other = seen.get(prefix);
    if (other) {
      issues.push({ context: name, message: `specPrefix ${prefix} is already used by "${other}".` });
    } else {
      seen.set(prefix, name);
    }
  }
  return issues;
}

export function isFirstSpecsContext(config: CheckerConfig, contextName: string): boolean {
  for (const [name, ctx] of Object.entries(config.contexts ?? {})) {
    if (!ctx.presets?.includes(SPECS_PRESET)) continue;
    return name === contextName;
  }
  return false;
}
