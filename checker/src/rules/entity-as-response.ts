import { SyntaxKind } from 'ts-morph';
import type { SourceFile, Project } from 'ts-morph';
import type { Rule, Finding } from '../types.js';
import { controllerPersistence, importedEntityNames, typeUsesEntity } from './nest-ast.js';

export const entityAsResponseRule: Rule = {
  id: 'entity-as-response',
  name: 'Entity as Response',
  description: 'Database entities should not be returned directly from controllers',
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

      const entityNames = importedEntityNames(sourceFile);
      const methods = cls.getMethods();
      
      for (const method of methods) {
        const hasRouteDecorator = method.getDecorators().some(d => 
          ['Get', 'Post', 'Put', 'Delete', 'Patch'].includes(d.getName())
        );
        
        if (!hasRouteDecorator) continue;

        const returnTypeText = method.getReturnTypeNode()?.getText() ?? '';
        
        if (typeUsesEntity(returnTypeText, entityNames)) {
          findings.push({
            rule: 'entity-as-response',
            severity: 'P1',
            file: sourceFile.getFilePath(),
            line: method.getStartLineNumber(),
            message: `Method ${method.getName()} returns ${returnTypeText}. Use DTOs for HTTP responses.`,
            fix: 'Create a response DTO and map the entity to it',
          });
        }

        // Check method body for direct entity returns
        const body = method.getBody();
        if (!body) continue;

        const returnStatements = body.getDescendantsOfKind(SyntaxKind.ReturnStatement);
        
        for (const returnStmt of returnStatements) {
          const expr = returnStmt.getExpression();
          if (!expr) continue;

          const exprText = expr.getText();
          
          if (controllerPersistence(exprText)) {
            findings.push({
              rule: 'entity-as-response',
              severity: 'P1',
              file: sourceFile.getFilePath(),
              line: returnStmt.getStartLineNumber(),
              message: 'Returning entity directly from repository call',
              fix: 'Map entity to DTO before returning',
            });
          }
        }
      }
    }

    return findings;
  },
};
