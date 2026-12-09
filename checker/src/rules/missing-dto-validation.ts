import type { SourceFile, Project } from 'ts-morph';
import type { Rule, Finding } from '../types.js';
import { isTypeValidator } from './nest-ast.js';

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
      if (className.endsWith('ResponseDto') || sourceFile.getBaseName().includes('.response.dto.ts')) continue;

      const properties = cls.getProperties();
      
      if (properties.length === 0) continue;

      for (const prop of properties) {
        const decorators = prop.getDecorators();
        const hasTypeValidator = decorators.some((decorator) => isTypeValidator(decorator.getName()));

        if (!hasTypeValidator) {
          findings.push({
            rule: 'missing-dto-validation',
            severity: 'P1',
            file: sourceFile.getFilePath(),
            line: prop.getStartLineNumber(),
            message: `Property '${prop.getName()}' in ${className} has no type validator. @IsOptional() alone accepts any value.`,
            fix: 'Add a class-validator type decorator (for example @IsString() or @IsEmail()). Pair @IsOptional() with one.',
          });
        }
      }
    }

    return findings;
  },
};
