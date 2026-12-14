import type { SourceFile, Project } from 'ts-morph';

export type Severity = 'P0' | 'P1' | 'P2' | 'P3';

export interface Finding {
  rule: string;
  severity: Severity;
  file: string;
  line?: number;
  message: string;
  fix?: string;
}

export interface Rule {
  id: string;
  name: string;
  description: string;
  severity: Severity;
  check: (sourceFile: SourceFile, project: Project, config: CheckerConfig) => Finding[];
}

export type SubdomainType = 'core' | 'supporting' | 'generic';

export type ContextRelationship =
  | 'customer-supplier'
  | 'conformist'
  | 'anticorruption-layer'
  | 'shared-kernel'
  | 'separate-ways'
  | 'open-host';

export interface ContextDependency {
  context: string;
  relationship: ContextRelationship;
}

export interface AggregateConfig {
  /** ORM class names for this root. `multi-aggregate-transaction` reads them. */
  orm?: string[];
}

export interface ContextConfig {
  path: string;
  /**
   * Context names this context may import, besides itself and `shared`.
   * Still valid. A `dependsOn` entry other than `separate-ways` is added here on load.
   */
  mayImport?: string[];
  subdomain?: string;
  /**
   * Preset ids. `ddd` turns on the model rules for this context.
   * `specs` turns on the living-spec rules. The two are independent.
   */
  presets?: string[];
  /**
   * Criterion id prefix, 2 to 5 letters, unique among contexts that use `specs`.
   * Omitted means the first letters of the context name.
   */
  specPrefix?: string;
  aggregates?: { [aggregateName: string]: AggregateConfig };
  dependsOn?: ContextDependency[];
}

export interface CheckerConfig {
  disabledRules?: string[];
  ignores?: Array<{
    rule: string;
    file?: string;
    reason?: string;
  }>;
  /**
   * Bounded-context import policy. Keys are context names.
   * `path` is a path prefix (posix, relative to the project root).
   */
  contexts?: {
    [contextName: string]: ContextConfig;
  };
  /** Path prefixes that every context may import (platform, and a shared kernel when one exists). */
  shared?: string[];
  layout?: {
    platform?: string;
    sharedKernel?: string;
    maxFilesPerFolder?: number;
    publicApiFile?: string;
    /**
     * Opt in to `primitive-id` on contexts that already use the `ddd` preset.
     * Off until a project wants branded ids.
     */
    primitiveIds?: boolean;
  };
  subdomains?: {
    [name: string]: {
      type: SubdomainType;
      path: string;
    };
  };
  /** Path to the glossary, usually DOMAIN.md. `glossary-drift` reads the forbidden-synonym column. */
  glossary?: string;
  /**
   * Living specs. Optional. Rules still run from defaults when a context lists `specs`
   * and the config has `subdomains`. `path` is a folder under each context, or a
   * project-root pattern containing `{subdomain}` and `{context}`.
   */
  specs?: {
    path?: string;
    watch?: string[];
    staleAfterCommits?: number;
  };
  /**
   * The app registers a global `APP_GUARD`. Per-route `@UseGuards` is then
   * optional; public routes opt out with `@Public()`.
   */
  globalAuthGuard?: boolean;
}
