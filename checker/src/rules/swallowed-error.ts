import { SyntaxKind } from 'ts-morph';
import type { SourceFile, Project } from 'ts-morph';
import type { Rule, Finding } from '../types.js';

export const swallowedErrorRule: Rule = {
  id: 'swallowed-error',
  name: 'Swallowed Error',
  description: 'Empty catch blocks hide errors',
  severity: 'P1',
  check: (sourceFile: SourceFile, _project: Project): Finding[] => {
    const findings: Finding[] = [];
    
    const catchClauses = sourceFile.getDescendantsOfKind(SyntaxKind.CatchClause);
    
    for (const catchClause of catchClauses) {
      const block = catchClause.getBlock();
      const statements = block.getStatements();
      
      // Empty catch block
      if (statements.length === 0) {
        findings.push({
          rule: 'swallowed-error',
          severity: 'P1',
          file: sourceFile.getFilePath(),
          line: catchClause.getStartLineNumber(),
          message: 'Empty catch block swallows errors',
          fix: 'Log the error, rethrow, or throw a domain exception',
        });
        continue;
      }

      // Check if only console.log (not proper logging)
      const hasOnlyConsoleLog = statements.length === 1 && 
        statements[0].getText().includes('console.log');
      
      if (hasOnlyConsoleLog) {
        findings.push({
          rule: 'swallowed-error',
          severity: 'P2',
          file: sourceFile.getFilePath(),
          line: catchClause.getStartLineNumber(),
          message: 'Catch block only logs to console',
          fix: 'Use Logger service or rethrow the error',
        });
      }

      // Check for catch-and-do-nothing patterns
      const blockText = block.getText();
      if (blockText.includes('// TODO') || blockText.includes('// ignore')) {
        findings.push({
          rule: 'swallowed-error',
          severity: 'P1',
          file: sourceFile.getFilePath(),
          line: catchClause.getStartLineNumber(),
          message: 'Catch block has TODO/ignore comment',
          fix: 'Handle the error properly or rethrow',
        });
      }
    }

    return findings;
  },
};
