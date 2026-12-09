import { SyntaxKind } from 'ts-morph';
import type { SourceFile, Project } from 'ts-morph';
import type { Rule, Finding } from '../types.js';

export const anyTypeRule: Rule = {
  id: 'any-type',
  name: 'Any Type Usage',
  description: 'Avoid using "any" type in business logic',
  severity: 'P3',
  check: (sourceFile: SourceFile, _project: Project): Finding[] => {
    const findings: Finding[] = [];
    
    // Skip test files and type definition files
    const filePath = sourceFile.getFilePath();
    if (filePath.includes('.spec.ts') || filePath.includes('.d.ts')) {
      return findings;
    }

    const anyKeywordNodes = sourceFile.getDescendantsOfKind(SyntaxKind.AnyKeyword);
    
    for (const node of anyKeywordNodes) {
      // `catch (error: any)` — the keyword sits under the catch variable, not the clause.
      if (node.getAncestors().some((ancestor) => ancestor.getKind() === SyntaxKind.CatchClause)) {
        continue;
      }

      findings.push({
        rule: 'any-type',
        severity: 'P3',
        file: sourceFile.getFilePath(),
        line: node.getStartLineNumber(),
        message: 'Using "any" type. Define proper types for type safety.',
        fix: 'Replace with specific type or unknown',
      });
    }

    return findings;
  },
};
