import { SyntaxKind } from 'ts-morph';
import type { SourceFile, Project } from 'ts-morph';
import type { Rule, Finding } from '../types.js';

export const missingTransactionRule: Rule = {
  id: 'missing-transaction',
  name: 'Missing Transaction',
  description: 'Multiple save/update operations should be wrapped in a transaction',
  severity: 'P2',
  check: (sourceFile: SourceFile, _project: Project): Finding[] => {
    const findings: Finding[] = [];
    
    const methods = sourceFile.getDescendantsOfKind(SyntaxKind.MethodDeclaration);
    
    for (const method of methods) {
      const body = method.getBody();
      if (!body) continue;

      const bodyText = body.getText();
      
      // Count persistence operations
      const saveCount = (bodyText.match(/\.save\(/g) || []).length;
      const updateCount = (bodyText.match(/\.update\(/g) || []).length;
      const deleteCount = (bodyText.match(/\.delete\(/g) || []).length;
      const insertCount = (bodyText.match(/\.insert\(/g) || []).length;
      
      const totalWrites = saveCount + updateCount + deleteCount + insertCount;
      
      if (totalWrites >= 2) {
        // Check if method uses transaction
        const hasTransaction = bodyText.includes('transaction') || 
                             bodyText.includes('queryRunner') ||
                             bodyText.includes('@Transaction') ||
                             bodyText.includes('manager.transaction');
        
        if (!hasTransaction) {
          findings.push({
            rule: 'missing-transaction',
            severity: 'P2',
            file: sourceFile.getFilePath(),
            line: method.getStartLineNumber(),
            message: `Method ${method.getName()} has ${totalWrites} write operations without transaction`,
            fix: 'Wrap multiple writes in a transaction to ensure atomicity',
          });
        }
      }
    }

    return findings;
  },
};
