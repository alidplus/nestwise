import { SyntaxKind } from 'ts-morph';
import type { SourceFile, Project } from 'ts-morph';
import type { Rule, Finding } from '../types.js';
import { controllerPersistence } from './nest-ast.js';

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

        const methodText = method.getText();
        if (/new\s+\w+Entity\s*\(/.test(methodText) || controllerPersistence(methodText)) {
          findings.push({
            rule: 'fat-controller',
            severity: 'P1',
            file: sourceFile.getFilePath(),
            line: method.getStartLineNumber(),
            message: `Method ${method.getName()} contains persistence. Move it to an application service.`,
            fix: 'Create or use an application service. A service method named update or delete is not persistence.',
          });
        }
      }
    }

    return findings;
  },
};
