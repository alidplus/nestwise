import { SyntaxKind } from 'ts-morph';
import type { SourceFile, Project } from 'ts-morph';
import type { Rule, Finding } from '../types.js';

export const sqlInjectionRule: Rule = {
  id: 'sql-injection',
  name: 'SQL Injection Risk',
  description: 'Raw SQL with string concatenation is vulnerable to SQL injection',
  severity: 'P0',
  check: (sourceFile: SourceFile, _project: Project): Finding[] => {
    const findings: Finding[] = [];
    
    const callExpressions = sourceFile.getDescendantsOfKind(SyntaxKind.CallExpression);
    
    for (const call of callExpressions) {
      const expr = call.getExpression();
      const exprText = expr.getText();
      
      if (!isSqlCall(exprText)) continue;

      const args = call.getArguments();
      if (args.length === 0) continue;

      const firstArg = args[0];
      
      // Check for template literals or string concatenation
      if (firstArg.getKind() === SyntaxKind.TemplateExpression) {
        findings.push({
          rule: 'sql-injection',
          severity: 'P0',
          file: sourceFile.getFilePath(),
          line: call.getStartLineNumber(),
          message: 'SQL query uses template literal with interpolation - SQL injection risk',
          fix: 'Use parameterized queries with QueryBuilder or prepared statements',
        });
      }

      if (firstArg.getKind() === SyntaxKind.BinaryExpression) {
        const binExpr = firstArg.asKind(SyntaxKind.BinaryExpression);
        if (binExpr?.getOperatorToken().getText() === '+') {
          findings.push({
            rule: 'sql-injection',
            severity: 'P0',
            file: sourceFile.getFilePath(),
            line: call.getStartLineNumber(),
            message: 'SQL query uses string concatenation - SQL injection risk',
            fix: 'Use parameterized queries with QueryBuilder or prepared statements',
          });
        }
      }
    }

    return findings;
  },
};

const SQL_CALL = /\.(query|execute|where|andWhere|orWhere|having|orderBy|addOrderBy)\s*$/;

function isSqlCall(expression: string): boolean {
  return SQL_CALL.test(expression);
}
