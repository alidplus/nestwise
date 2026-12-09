import { SyntaxKind } from 'ts-morph';
import type { SourceFile, Project } from 'ts-morph';
import type { Rule, Finding } from '../types.js';

export const n1QueryRule: Rule = {
  id: 'n1-query',
  name: 'N+1 Query Pattern',
  description: 'Potential N+1 query: loading relations in a loop',
  severity: 'P2',
  check: (sourceFile: SourceFile, _project: Project): Finding[] => {
    const findings: Finding[] = [];
    
    const forStatements = sourceFile.getDescendantsOfKind(SyntaxKind.ForOfStatement);
    
    for (const forStmt of forStatements) {
      const body = forStmt.getStatement();
      if (!body) continue;

      const bodyText = body.getText();
      
      // Look for database access patterns in loop
      const hasDbAccess = 
        bodyText.includes('.findOne') ||
        bodyText.includes('.find(') ||
        bodyText.includes('.query(') ||
        bodyText.includes('await ') && (
          bodyText.includes('.relations') ||
          bodyText.includes('.leftJoinAndSelect')
        );

      if (hasDbAccess) {
        findings.push({
          rule: 'n1-query',
          severity: 'P2',
          file: sourceFile.getFilePath(),
          line: forStmt.getStartLineNumber(),
          message: 'Potential N+1 query: database access in loop',
          fix: 'Use eager loading with relations or QueryBuilder with joins',
        });
      }
    }

    // Also check for Promise.all with map that does DB calls
    const callExpressions = sourceFile.getDescendantsOfKind(SyntaxKind.CallExpression);
    
    for (const call of callExpressions) {
      const expr = call.getExpression();
      
      if (!expr.getText().includes('Promise.all')) continue;

      const args = call.getArguments();
      if (args.length === 0) continue;

      const arg = args[0];
      const argText = arg.getText();
      
      if (argText.includes('.map') && (
        argText.includes('.findOne') ||
        argText.includes('.find(') ||
        argText.includes('.query')
      )) {
        findings.push({
          rule: 'n1-query',
          severity: 'P2',
          file: sourceFile.getFilePath(),
          line: call.getStartLineNumber(),
          message: 'Potential N+1 query: Promise.all with mapped DB calls',
          fix: 'Load all data with one query using WHERE IN',
        });
      }
    }

    return findings;
  },
};
