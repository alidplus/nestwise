import { SyntaxKind } from 'ts-morph';
import type { SourceFile, Project } from 'ts-morph';
import type { Finding, Rule } from '../types.js';

export const consoleLogRule: Rule = {
  id: 'console-log',
  name: 'Console Log',
  description: 'Application code should log through the NestJS Logger',
  severity: 'P3',
  check: (sourceFile: SourceFile, _project: Project): Finding[] => {
    const findings: Finding[] = [];
    for (const call of sourceFile.getDescendantsOfKind(SyntaxKind.CallExpression)) {
      const text = call.getExpression().getText();
      if (text !== 'console.log' && text !== 'console.debug' && text !== 'console.info') {
        continue;
      }
      findings.push({
        rule: 'console-log',
        severity: 'P3',
        file: sourceFile.getFilePath(),
        line: call.getStartLineNumber(),
        message: `${text} bypasses structured logging.`,
        fix: 'Inject Logger from @nestjs/common and log with context.',
      });
    }
    return findings;
  },
};
