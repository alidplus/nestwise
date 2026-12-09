import { SyntaxKind } from 'ts-morph';
import type { SourceFile, Project } from 'ts-morph';
import type { Rule, Finding } from '../types.js';

export const godModuleRule: Rule = {
  id: 'god-module',
  name: 'God Module',
  description: 'Module imports too many other modules',
  severity: 'P1',
  check: (sourceFile: SourceFile, _project: Project): Finding[] => {
    const findings: Finding[] = [];
    
    if (!sourceFile.getFilePath().includes('.module.ts')) {
      return findings;
    }

    const fileName = sourceFile.getBaseName();
    
    // Skip common shared modules
    if (fileName.includes('shared') || 
        fileName.includes('common') ||
        fileName === 'app.module.ts') {
      return findings;
    }

    const decorators = sourceFile.getDescendantsOfKind(SyntaxKind.Decorator);
    
    for (const decorator of decorators) {
      if (decorator.getName() !== 'Module') continue;

      const args = decorator.getArguments();
      if (args.length === 0) continue;

      const config = args[0];
      if (!config.asKind(SyntaxKind.ObjectLiteralExpression)) continue;

      const importsProperty = config.asKind(SyntaxKind.ObjectLiteralExpression)
        ?.getProperty('imports');
      
      if (!importsProperty) continue;

      const initializer = importsProperty.asKind(SyntaxKind.PropertyAssignment)
        ?.getInitializer();
      
      if (!initializer || !initializer.asKind(SyntaxKind.ArrayLiteralExpression)) {
        continue;
      }

      const elements = initializer.asKind(SyntaxKind.ArrayLiteralExpression)
        ?.getElements() || [];
      
      // Threshold: more than 8 imports is suspicious
      if (elements.length > 8) {
        findings.push({
          rule: 'god-module',
          severity: 'P1',
          file: sourceFile.getFilePath(),
          line: decorator.getStartLineNumber(),
          message: `Module imports ${elements.length} other modules. Consider splitting into smaller modules.`,
          fix: 'Break into smaller, more focused modules by domain',
        });
      }
    }

    return findings;
  },
};
