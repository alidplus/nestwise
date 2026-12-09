import { SyntaxKind } from 'ts-morph';
import type { SourceFile, Project } from 'ts-morph';
import type { Rule, Finding } from '../types.js';

export const hardcodedSecretRule: Rule = {
  id: 'hardcoded-secret',
  name: 'Hardcoded Secret',
  description: 'Secrets should not be hardcoded in source code',
  severity: 'P0',
  check: (sourceFile: SourceFile, _project: Project): Finding[] => {
    const findings: Finding[] = [];
    
    // Skip test files
    if (sourceFile.getFilePath().includes('.spec.ts')) {
      return findings;
    }

    const stringLiterals = sourceFile.getDescendantsOfKind(SyntaxKind.StringLiteral);
    
    const secretPatterns = [
      { pattern: /^sk_live_[a-zA-Z0-9]{24,}/, name: 'Stripe API key' },
      { pattern: /^pk_live_[a-zA-Z0-9]{24,}/, name: 'Stripe publishable key' },
      { pattern: /^[A-Za-z0-9+/]{40,}={0,2}$/, name: 'Base64 secret (possible API key)' },
      { pattern: /^ghp_[a-zA-Z0-9]{36}/, name: 'GitHub token' },
      { pattern: /^xox[baprs]-[a-zA-Z0-9-]+/, name: 'Slack token' },
      { pattern: /AIza[0-9A-Za-z\\-_]{35}/, name: 'Google API key' },
      { pattern: /^postgres:\/\/.*:.*@/, name: 'Database connection string with password' },
    ];

    for (const literal of stringLiterals) {
      const value = literal.getLiteralValue();
      
      // Check against secret patterns
      for (const { pattern, name } of secretPatterns) {
        if (pattern.test(value)) {
          findings.push({
            rule: 'hardcoded-secret',
            severity: 'P0',
            file: sourceFile.getFilePath(),
            line: literal.getStartLineNumber(),
            message: `Possible hardcoded ${name}`,
            fix: 'Move to environment variables and load via ConfigService',
          });
        }
      }

      // Check for suspicious variable names with literal values
      const parent = literal.getParent();
      if (parent?.getKind() === SyntaxKind.PropertyAssignment) {
        const propName = parent.asKind(SyntaxKind.PropertyAssignment)?.getName().toLowerCase();
        
        if (propName && (
          propName.includes('secret') ||
          propName.includes('password') ||
          propName.includes('apikey') ||
          propName.includes('token')
        ) && value.length > 8) {
          findings.push({
            rule: 'hardcoded-secret',
            severity: 'P0',
            file: sourceFile.getFilePath(),
            line: literal.getStartLineNumber(),
            message: `Property '${propName}' appears to have a hardcoded secret`,
            fix: 'Load from environment variables',
          });
        }
      }
    }

    return findings;
  },
};
