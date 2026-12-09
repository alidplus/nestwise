import { SyntaxKind } from 'ts-morph';
import type { SourceFile, Project } from 'ts-morph';
import type { Rule, Finding } from '../types.js';

export const missingDtoValidationRule: Rule = {
  id: 'missing-dto-validation',
  name: 'Missing DTO Validation',
  description: 'DTOs should have class-validator decorators',
  severity: 'P1',
  check: (sourceFile: SourceFile, _project: Project): Finding[] => {
    const findings: Finding[] = [];
    
    if (!sourceFile.getFilePath().includes('.dto.ts')) {
      return findings;
    }

    const classes = sourceFile.getClasses();
    
    for (const cls of classes) {
      const className = cls.getName();
      if (!className || !className.includes('Dto')) continue;

      const properties = cls.getProperties();
      
      if (properties.length === 0) continue;

      for (const prop of properties) {
        const decorators = prop.getDecorators();
        
        // Check if property has any validation decorator
        const hasValidation = decorators.some(d => {
          const name = d.getName();
          return name.startsWith('Is') || 
                 name.startsWith('Min') || 
                 name.startsWith('Max') ||
                 name === 'ValidateNested' ||
                 name === 'IsOptional';
        });

        if (!hasValidation && !prop.hasQuestionToken()) {
          findings.push({
            rule: 'missing-dto-validation',
            severity: 'P1',
            file: sourceFile.getFilePath(),
            line: prop.getStartLineNumber(),
            message: `Property '${prop.getName()}' in ${className} has no validation decorator`,
            fix: 'Add appropriate class-validator decorator (e.g., @IsString(), @IsEmail())',
          });
        }
      }
    }

    return findings;
  },
};
