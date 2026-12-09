import { SyntaxKind } from 'ts-morph';
import type { SourceFile, Project } from 'ts-morph';
import type { Finding, Rule } from '../types.js';

export const typeormSynchronizeRule: Rule = {
  id: 'typeorm-synchronize',
  name: 'TypeORM synchronize',
  description: 'synchronize: true mutates the schema on boot and will drop data',
  severity: 'P1',
  check: (sourceFile: SourceFile, _project: Project): Finding[] => {
    const findings: Finding[] = [];
    for (const property of sourceFile.getDescendantsOfKind(SyntaxKind.PropertyAssignment)) {
      if (property.getName() !== 'synchronize') continue;
      if (property.getInitializer()?.getText() !== 'true') continue;
      findings.push({
        rule: 'typeorm-synchronize',
        severity: 'P1',
        file: sourceFile.getFilePath(),
        line: property.getStartLineNumber(),
        message: 'synchronize: true changes the database schema at startup.',
        fix: 'Set synchronize: false and ship a migration. A disposable test database is the only place this belongs, and spec files are not scanned.',
      });
    }
    return findings;
  },
};
