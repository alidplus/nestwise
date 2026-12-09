import { SyntaxKind } from 'ts-morph';
import type { SourceFile, Project } from 'ts-morph';
import type { Rule, Finding } from '../types.js';

export const circularDependencyRule: Rule = {
  id: 'circular-dependency',
  name: 'Circular Dependency',
  description: 'Modules have circular dependencies requiring forwardRef',
  severity: 'P1',
  check: (sourceFile: SourceFile, _project: Project): Finding[] => {
    const findings: Finding[] = [];
    
    if (!sourceFile.getFilePath().includes('.module.ts')) {
      return findings;
    }

    const callExpressions = sourceFile.getDescendantsOfKind(SyntaxKind.CallExpression);
    
    for (const call of callExpressions) {
      const expr = call.getExpression();
      
      if (expr.getText() === 'forwardRef') {
        findings.push({
          rule: 'circular-dependency',
          severity: 'P1',
          file: sourceFile.getFilePath(),
          line: call.getStartLineNumber(),
          message: 'Using forwardRef indicates circular dependency between modules',
          fix: 'Refactor module boundaries to remove circular dependency',
        });
      }
    }

    return findings;
  },
};
