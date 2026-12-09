import { SyntaxKind } from 'ts-morph';
import type { SourceFile, Project } from 'ts-morph';
import type { Rule, Finding } from '../types.js';

export const missingWhitelistRule: Rule = {
  id: 'missing-validation-whitelist',
  name: 'Missing Validation Whitelist',
  description: 'ValidationPipe should have whitelist: true to prevent extra properties',
  severity: 'P0',
  check: (sourceFile: SourceFile, _project: Project): Finding[] => {
    const findings: Finding[] = [];
    
    // Only check main.ts or bootstrap files
    if (!sourceFile.getFilePath().includes('main.ts') && 
        !sourceFile.getFilePath().includes('bootstrap')) {
      return findings;
    }

    const newExpressions = sourceFile.getDescendantsOfKind(SyntaxKind.NewExpression);
    
    for (const newExpr of newExpressions) {
      const expr = newExpr.getExpression();
      
      if (expr.getText() !== 'ValidationPipe') continue;

      const args = newExpr.getArguments();
      
      // No arguments - using defaults (bad)
      if (args.length === 0) {
        findings.push({
          rule: 'missing-validation-whitelist',
          severity: 'P0',
          file: sourceFile.getFilePath(),
          line: newExpr.getStartLineNumber(),
          message: 'ValidationPipe without configuration',
          fix: 'Add { whitelist: true, forbidNonWhitelisted: true }',
        });
        continue;
      }

      const config = args[0];
      if (!config.asKind(SyntaxKind.ObjectLiteralExpression)) continue;

      const properties = config.asKind(SyntaxKind.ObjectLiteralExpression)
        ?.getProperties() || [];
      
      const hasWhitelist = properties.some(p => 
        p.asKind(SyntaxKind.PropertyAssignment)?.getName() === 'whitelist'
      );

      if (!hasWhitelist) {
        findings.push({
          rule: 'missing-validation-whitelist',
          severity: 'P0',
          file: sourceFile.getFilePath(),
          line: newExpr.getStartLineNumber(),
          message: 'ValidationPipe missing whitelist: true',
          fix: 'Add whitelist: true to prevent extra properties',
        });
      }
    }

    return findings;
  },
};
