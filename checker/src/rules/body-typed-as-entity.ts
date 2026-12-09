import type { SourceFile, Project } from 'ts-morph';
import type { Finding, Rule } from '../types.js';
import { importedEntityNames, typeUsesEntity } from './nest-ast.js';

export const bodyTypedAsEntityRule: Rule = {
  id: 'body-typed-as-entity',
  name: 'Request Body Typed as Entity',
  description: '@Body() should be a validated DTO, not a persistence entity',
  severity: 'P1',
  check: (sourceFile: SourceFile, _project: Project): Finding[] => {
    if (!sourceFile.getFilePath().includes('.controller.ts')) return [];

    const findings: Finding[] = [];
    const entityNames = importedEntityNames(sourceFile);
    for (const cls of sourceFile.getClasses()) {
      if (!cls.getDecorator('Controller')) continue;
      for (const method of cls.getMethods()) {
        for (const param of method.getParameters()) {
          const isBody = param.getDecorators().some((d) => d.getName() === 'Body');
          if (!isBody) continue;
          const typeName = param.getTypeNode()?.getText() ?? '';
          if (typeUsesEntity(typeName, entityNames)) {
            findings.push({
              rule: 'body-typed-as-entity',
              severity: 'P1',
              file: sourceFile.getFilePath(),
              line: param.getStartLineNumber(),
              message: `@Body() is typed as ${typeName}. Clients would be coupled to the table shape.`,
              fix: 'Introduce a request DTO with class-validator decorators.',
            });
          }
        }
      }
    }
    return findings;
  },
};
