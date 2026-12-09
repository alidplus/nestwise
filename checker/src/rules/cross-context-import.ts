import path from 'node:path';
import type { SourceFile, Project } from 'ts-morph';
import type { CheckerConfig, Finding, Rule } from '../types.js';

function normalize(p: string): string {
  return p.replace(/\\/g, '/');
}

function matchesPrefix(filePath: string, prefix: string): boolean {
  const file = normalize(filePath);
  const needle = normalize(prefix).replace(/^\.\//, '').replace(/\/$/, '');
  return file.includes(`/${needle}/`) || file.endsWith(`/${needle}`);
}

export const crossContextImportRule: Rule = {
  id: 'cross-context-import',
  name: 'Cross-Context Import',
  description: 'A bounded context imports another context it is not allowed to depend on',
  severity: 'P1',
  check: (sourceFile: SourceFile, _project: Project, config: CheckerConfig): Finding[] => {
    const contexts = config.contexts;
    if (!contexts) return [];

    const filePath = sourceFile.getFilePath();
    const entries = Object.entries(contexts);
    const owner = entries
      .filter(([, ctx]) => matchesPrefix(filePath, ctx.path))
      .sort((a, b) => b[1].path.length - a[1].path.length)[0];

    if (!owner) return [];

    const [ownerName, ownerCtx] = owner;
    const allowed = new Set([ownerName, ...(ownerCtx.mayImport ?? [])]);
    const shared = config.shared ?? [];
    const findings: Finding[] = [];

    for (const imp of sourceFile.getImportDeclarations()) {
      const spec = imp.getModuleSpecifierValue();
      if (!spec.startsWith('.')) continue;

      const resolved = normalize(
        path.normalize(path.join(path.dirname(filePath), spec)),
      );

      if (shared.some((prefix) => matchesPrefix(resolved, prefix))) continue;

      const target = entries.find(([, ctx]) => matchesPrefix(resolved, ctx.path));
      if (!target) continue;

      const [targetName] = target;
      if (allowed.has(targetName)) continue;

      findings.push({
        rule: 'cross-context-import',
        severity: 'P1',
        file: filePath,
        line: imp.getStartLineNumber(),
        message: `Context "${ownerName}" imports "${targetName}" (${spec}), which its boundary does not allow.`,
        fix: `Publish a domain event or call an application service that "${ownerName}" is allowed to import. Update contexts.${ownerName}.mayImport only with an ADR.`,
      });
    }

    return findings;
  },
};
