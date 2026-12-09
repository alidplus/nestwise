import { SyntaxKind } from 'ts-morph';
import type { SourceFile, Project } from 'ts-morph';
import type { Finding, Rule } from '../types.js';

const CLIENT_DECORATORS = new Set(['Body', 'Query', 'Param']);

/**
 * Multi-tenant apps must take the tenant from the authenticated membership.
 * A client-supplied tenant id is a cross-tenant access bug.
 */
export const clientTenantIdRule: Rule = {
  id: 'client-tenant-id',
  name: 'Client-supplied tenant id',
  description: 'tenantId on a request DTO or @Body/@Query/@Param lets the caller choose the tenant',
  severity: 'P1',
  check: (sourceFile: SourceFile, _project: Project): Finding[] => {
    const filePath = sourceFile.getFilePath();
    const findings: Finding[] = [];

    if (filePath.includes('.controller.ts')) {
      for (const decorator of sourceFile.getDescendantsOfKind(SyntaxKind.Decorator)) {
        if (!CLIENT_DECORATORS.has(decorator.getName())) continue;
        const arg = decorator.getArguments()[0];
        if (!arg) continue;
        const text = arg.getText();
        if (text !== "'tenantId'" && text !== '"tenantId"' && text !== "'organizationId'" && text !== '"organizationId"') {
          continue;
        }
        findings.push(finding(sourceFile, decorator.getStartLineNumber(), `@${decorator.getName()}(${text})`));
      }
    }

    if (filePath.includes('.dto.ts') && !filePath.includes('.response.dto.ts')) {
      for (const cls of sourceFile.getClasses()) {
        const name = cls.getName() ?? '';
        if (name.endsWith('ResponseDto')) continue;
        for (const prop of cls.getProperties()) {
          if (prop.getName() !== 'tenantId' && prop.getName() !== 'organizationId') continue;
          findings.push(finding(sourceFile, prop.getStartLineNumber(), `property ${prop.getName()}`));
        }
      }
    }

    return findings;
  },
};

function finding(sourceFile: SourceFile, line: number, where: string): Finding {
  return {
    rule: 'client-tenant-id',
    severity: 'P1',
    file: sourceFile.getFilePath(),
    line,
    message: `Tenant is taken from the client (${where}). The caller can pick another tenant.`,
    fix: 'Read the tenant from the authenticated actor (guard or @CurrentActor()). Do not accept tenantId on the body, query, or route unless an ADR describes a platform-admin path.',
  };
}
