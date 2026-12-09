import { SyntaxKind } from 'ts-morph';
import type { SourceFile, Project } from 'ts-morph';
import type { Rule, Finding } from '../types.js';

export const repositoryInControllerRule: Rule = {
  id: 'repository-in-controller',
  name: 'Repository Injected in Controller',
  description: 'Controllers should not directly inject repositories',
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

      const constructor = cls.getConstructors()[0];
      if (!constructor) continue;

      const parameters = constructor.getParameters();
      
      for (const param of parameters) {
        const typeName = param.getTypeNode()?.getText() ?? '';
        
        // Check if parameter is a repository
        if (typeName.includes('Repository') || typeName.includes('repository')) {
          findings.push({
            rule: 'repository-in-controller',
            severity: 'P1',
            file: sourceFile.getFilePath(),
            line: param.getStartLineNumber(),
            message: `Controller injects ${typeName}. Controllers should only inject application services.`,
            fix: 'Create an application service and inject that instead',
          });
        }

        // Check for TypeORM's InjectRepository decorator
        const injectRepoDecorator = param.getDecorators().find(d => 
          d.getName() === 'InjectRepository'
        );
        
        if (injectRepoDecorator) {
          findings.push({
            rule: 'repository-in-controller',
            severity: 'P1',
            file: sourceFile.getFilePath(),
            line: param.getStartLineNumber(),
            message: 'Controller uses @InjectRepository. Repositories belong in infrastructure layer.',
            fix: 'Create an application service that uses the repository',
          });
        }
      }
    }

    return findings;
  },
};
