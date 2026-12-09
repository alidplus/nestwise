import { SyntaxKind } from 'ts-morph';
import type { SourceFile, Project } from 'ts-morph';
import type { Rule, Finding } from '../types.js';

export const processEnvRule: Rule = {
  id: 'process-env-outside-config',
  name: 'process.env Outside Config',
  description: 'Environment variables should be accessed through ConfigModule',
  severity: 'P2',
  check: (sourceFile: SourceFile, _project: Project): Finding[] => {
    const findings: Finding[] = [];
    
    const filePath = sourceFile.getFilePath();
    
    // Allow in config files
    if (filePath.includes('/config/') || 
        filePath.includes('config.ts') ||
        filePath.includes('main.ts')) {
      return findings;
    }

    const propertyAccessExpressions = sourceFile.getDescendantsOfKind(
      SyntaxKind.PropertyAccessExpression
    );
    
    for (const expr of propertyAccessExpressions) {
      const text = expr.getText();
      
      if (text.startsWith('process.env.')) {
        findings.push({
          rule: 'process-env-outside-config',
          severity: 'P2',
          file: sourceFile.getFilePath(),
          line: expr.getStartLineNumber(),
          message: `Direct process.env access: ${text}`,
          fix: 'Use ConfigService to access environment variables',
        });
      }
    }

    return findings;
  },
};
