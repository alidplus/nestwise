import type { SourceFile, Project } from 'ts-morph';
import type { Finding, Rule } from '../types.js';

export const globalFeatureModuleRule: Rule = {
  id: 'global-feature-module',
  name: 'Global Feature Module',
  description: 'Feature modules should not be @Global(); that hides dependencies',
  severity: 'P1',
  check: (sourceFile: SourceFile, _project: Project): Finding[] => {
    const filePath = sourceFile.getFilePath().replace(/\\/g, '/');
    if (
      filePath.endsWith('/app.module.ts') ||
      filePath.endsWith('/config.module.ts') ||
      filePath.includes('/config/')
    ) {
      return [];
    }

    const findings: Finding[] = [];
    for (const cls of sourceFile.getClasses()) {
      const globalDec = cls.getDecorator('Global');
      if (!globalDec) continue;
      findings.push({
        rule: 'global-feature-module',
        severity: 'P1',
        file: sourceFile.getFilePath(),
        line: globalDec.getStartLineNumber(),
        message: `@Global() on ${cls.getName() ?? 'a feature module'} makes every dependency implicit.`,
        fix: 'Import the module where it is used. Reserve @Global() for ConfigModule.',
      });
    }
    return findings;
  },
};
