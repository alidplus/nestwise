import { SyntaxKind, type ObjectLiteralExpression, type SourceFile, type Project } from 'ts-morph';
import type { Rule, Finding } from '../types.js';

const INFRA_MODULES = new Set([
  'ConfigModule',
  'TypeOrmModule',
  'ScheduleModule',
  'ThrottlerModule',
  'CacheModule',
  'CqrsModule',
  'JwtModule',
  'PassportModule',
  'EventEmitterModule',
  'BullModule',
  'LoggerModule',
]);

export const godModuleRule: Rule = {
  id: 'god-module',
  name: 'God Module',
  description: 'A feature module imports too many modules, or a shared module imports features',
  severity: 'P1',
  check: (sourceFile: SourceFile, _project: Project): Finding[] => {
    const fileName = sourceFile.getBaseName();
    if (!fileName.endsWith('.module.ts') || fileName === 'app.module.ts') return [];

    const findings: Finding[] = [];
    const grabBag = fileName === 'shared.module.ts' || fileName === 'common.module.ts';

    for (const decorator of sourceFile.getDescendantsOfKind(SyntaxKind.Decorator)) {
      if (decorator.getName() !== 'Module') continue;
      const config = decorator.getArguments()[0]?.asKind(SyntaxKind.ObjectLiteralExpression);
      if (!config) continue;

      const imports = arrayElements(config, 'imports');
      if (grabBag) {
        const feature = imports.find((text) => !isInfraImport(text));
        if (feature) {
          findings.push({
            rule: 'god-module',
            severity: 'P1',
            file: sourceFile.getFilePath(),
            line: decorator.getStartLineNumber(),
            message: `${fileName} imports ${feature}. A shared kernel does not import feature modules.`,
            fix: 'Keep shared domain-free. Feature modules import the kernel, never the other way around.',
          });
        }
      } else if (imports.length > 8) {
        findings.push({
          rule: 'god-module',
          severity: 'P1',
          file: sourceFile.getFilePath(),
          line: decorator.getStartLineNumber(),
          message: `Module imports ${imports.length} other modules. Consider splitting it by domain.`,
          fix: 'Break it into smaller modules. The composition root (app.module.ts) is the place that imports every feature.',
        });
      }
    }

    return findings;
  },
};

function arrayElements(config: ObjectLiteralExpression, name: string): string[] {
  const initializer = config
    .getProperty(name)
    ?.asKind(SyntaxKind.PropertyAssignment)
    ?.getInitializer()
    ?.asKind(SyntaxKind.ArrayLiteralExpression);
  if (!initializer) return [];
  return initializer.getElements().map((element) => element.getText());
}

function isInfraImport(text: string): boolean {
  const head = text.trim().split('.')[0]?.replace(/\(.*/, '') ?? text;
  return INFRA_MODULES.has(head);
}
