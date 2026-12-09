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
   * `mayImport` lists context names this context may import from,
   * in addition to itself and any prefix in `shared`.
   */
  contexts?: {
    [contextName: string]: {
      path: string;
      mayImport?: string[];
    };
  };
  /** Path prefixes that every context may import (shared kernel, config). */
  shared?: string[];
  /**
   * The app registers a global `APP_GUARD`. Per-route `@UseGuards` is then
   * optional; public routes opt out with `@Public()`.
   */
  globalAuthGuard?: boolean;
}
