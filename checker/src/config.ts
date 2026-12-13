import type { CheckerConfig, ContextConfig, ContextRelationship } from './types.js';

const ALLOWS_IMPORT = new Set<ContextRelationship>([
  'customer-supplier',
  'conformist',
  'anticorruption-layer',
  'shared-kernel',
  'open-host',
]);

function isRelationship(value: string): value is ContextRelationship {
  return (
    value === 'customer-supplier' ||
    value === 'conformist' ||
    value === 'anticorruption-layer' ||
    value === 'shared-kernel' ||
    value === 'separate-ways' ||
    value === 'open-host'
  );
}

function allowedByDependsOn(ctx: ContextConfig): string[] {
  const names: string[] = [];
  for (const dep of ctx.dependsOn ?? []) {
    if (!dep || typeof dep.context !== 'string' || !isRelationship(dep.relationship)) continue;
    if (!ALLOWS_IMPORT.has(dep.relationship)) continue;
    names.push(dep.context);
  }
  return names;
}

/**
 * Accept config schema v1 (`contexts`, `mayImport`, `shared`) and v2
 * (`layout`, `subdomains`, `presets`, `aggregates`, `dependsOn`).
 * A named dependency other than `separate-ways` is also an allowed import,
 * so the existing cross-context rule keeps working. Relationship layers are `relationship-violation`.
 */
export function normalizeConfig(input: CheckerConfig): CheckerConfig {
  if (!input.contexts) return input;
  const contexts: NonNullable<CheckerConfig['contexts']> = {};
  for (const [name, ctx] of Object.entries(input.contexts)) {
    const extra = allowedByDependsOn(ctx);
    if (extra.length === 0) {
      contexts[name] = ctx;
      continue;
    }
    contexts[name] = {
      ...ctx,
      mayImport: [...new Set([...(ctx.mayImport ?? []), ...extra])],
    };
  }
  return { ...input, contexts };
}
