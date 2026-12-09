import { SyntaxKind } from 'ts-morph';
import type { SourceFile, Project } from 'ts-morph';
import type { Rule, Finding } from '../types.js';

export const fatControllerRule: Rule = {
  id: 'fat-controller',
  name: 'Fat Controller',
  description: 'Controllers should be thin adapters that delegate to services',
  severity: 'P1',
  check: (sourceFile: SourceFile, _project: Project): Finding[] => {
    const findings: Finding[] = [];
    
    if (!sourceFile.getFilePath().includes('.controller.ts')) {
      return findings;
    }

    const classes = sourceFile.getClasses();
    
    for (const cls of classes) {
      const decorator = cls.getDecorator('Controller');
      if (!decorator) continue;

      const methods = cls.getMethods();
      
      for (const method of methods) {
        // Check if method has route decorator (@Get, @Post, etc.)
        const hasRouteDecorator = method.getDecorators().some(d => 
          ['Get', 'Post', 'Put', 'Delete', 'Patch'].includes(d.getName())
        );
        
        if (!hasRouteDecorator) continue;

        const body = method.getBody();
        const block = body?.asKind(SyntaxKind.Block);
        if (!block) continue;

        const statements = block.getStatements();
        
        // Red flag: More than 10 statements in a controller method
        if (statements.length > 10) {
          findings.push({
            rule: 'fat-controller',
            severity: 'P1',
            file: sourceFile.getFilePath(),
            line: method.getStartLineNumber(),
            message: `Method ${method.getName()} has ${statements.length} statements. Controllers should delegate to services.`,
            fix: 'Extract business logic to an application service',
          });
        }

        // Red flag: Business logic keywords in controller
        const methodText = method.getText();
        const businessLogicPatterns = [
          /new\s+\w+Entity\(/,  // Creating entities
          /\.save\(/,            // Direct persistence
          /\.update\(/,
          /\.delete\(/,
          /if\s*\([^)]+\)\s*{[^}]{50,}}/,  // Complex conditionals
        ];

        for (const pattern of businessLogicPatterns) {
          if (pattern.test(methodText)) {
            findings.push({
              rule: 'fat-controller',
              severity: 'P1',
              file: sourceFile.getFilePath(),
              line: method.getStartLineNumber(),
              message: `Method ${method.getName()} contains business logic. Move to application service.`,
              fix: 'Create or use an application service for business logic',
            });
            break;
          }
        }
      }
    }

    return findings;
  },
};
