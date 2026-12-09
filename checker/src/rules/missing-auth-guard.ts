import { SyntaxKind } from 'ts-morph';
import type { SourceFile, Project } from 'ts-morph';
import type { CheckerConfig, Rule, Finding } from '../types.js';

export const missingAuthGuardRule: Rule = {
  id: 'missing-auth-guard',
  name: 'Missing Auth Guard',
  description: 'Controller or route should have authentication guard',
  severity: 'P2',
  check: (sourceFile: SourceFile, _project: Project, config: CheckerConfig): Finding[] => {
    if (config.globalAuthGuard) return [];
    const findings: Finding[] = [];
    
    if (!sourceFile.getFilePath().includes('.controller.ts')) {
      return findings;
    }

    const classes = sourceFile.getClasses();
    
    for (const cls of classes) {
      const controllerDecorator = cls.getDecorator('Controller');
      if (!controllerDecorator) continue;

      // Check if controller has UseGuards at class level
      const classGuards = cls.getDecorators().some(d => d.getName() === 'UseGuards');
      
      const methods = cls.getMethods();
      
      for (const method of methods) {
        const hasRouteDecorator = method.getDecorators().some(d => 
          ['Get', 'Post', 'Put', 'Delete', 'Patch'].includes(d.getName())
        );
        
        if (!hasRouteDecorator) continue;

        // Check if method has UseGuards or Public decorator
        const methodGuards = method.getDecorators().some(d => 
          d.getName() === 'UseGuards' || d.getName() === 'Public'
        );

        if (!classGuards && !methodGuards) {
          findings.push({
            rule: 'missing-auth-guard',
            severity: 'P2',
            file: sourceFile.getFilePath(),
            line: method.getStartLineNumber(),
            message: `Route ${method.getName()} has no authentication guard`,
            fix: 'Add @UseGuards() decorator or @Public() if intentionally public',
          });
        }
      }
    }

    return findings;
  },
};
