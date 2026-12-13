import path from 'node:path';
import type { Project, SourceFile } from 'ts-morph';
import type { CheckerConfig, Finding, Rule } from '../types.js';
import {
  allowedTopLevel,
  allowsOrmEntity,
  contextEntries,
  isDomainForbiddenPackage,
  isFirstMatch,
  isNestOrOrm,
  isPublicApiImport,
  isTestFile,
  isValidSubdomainType,
  layerOf,
  layoutEnabled,
  maxFilesPerFolder,
  norm,
  ownerByPath,
  platformPath,
  publicApiFile,
  relFromSrc,
  resolveImport,
  sharedKernelPath,
  strictNested,
  subdomainEntries,
  trimPath,
  type LayerName,
} from './layout-shared.js';

const ROLE_SUFFIXES: Array<{ match: (base: string) => boolean; layer: LayerName; label: string }> = [
  { match: (base) => base.endsWith('.controller.ts'), layer: 'presentation', label: '.controller.ts' },
  { match: (base) => base.endsWith('.orm-entity.ts'), layer: 'infrastructure', label: '.orm-entity.ts' },
  { match: (base) => base.endsWith('.use-case.ts'), layer: 'application', label: '.use-case.ts' },
  { match: (base) => base.endsWith('.adapter.ts'), layer: 'infrastructure', label: '.adapter.ts' },
  { match: (base) => base.endsWith('.mapper.ts'), layer: 'infrastructure', label: '.mapper.ts' },
  { match: (base) => base.endsWith('.port.ts'), layer: 'application', label: '.port.ts' },
  { match: (base) => base.endsWith('.policy.ts'), layer: 'domain', label: '.policy.ts' },
  { match: (base) => base.endsWith('.specification.ts'), layer: 'domain', label: '.specification.ts' },
  {
    match: (base) => base.startsWith('typeorm-') && base.endsWith('.repository.ts'),
    layer: 'infrastructure',
    label: 'typeorm-*.repository.ts',
  },
];

function hit(
  rule: string,
  severity: Finding['severity'],
  file: string,
  message: string,
  fix: string,
  line?: number,
): Finding {
  return { rule, severity, file, line, message, fix };
}

export const srcLayoutRule: Rule = {
  id: 'src-layout',
  name: 'Source Layout',
  description:
    'A context is nested at src/<subdomain>/<context>. Top-level src entries are declared subdomains, platform/, shared-kernel/, main.ts, or app.module.ts.',
  severity: 'P2',
  check(sourceFile: SourceFile, project: Project, config: CheckerConfig): Finding[] {
    if (!layoutEnabled(config)) return [];
    const filePath = sourceFile.getFilePath();
    const rel = relFromSrc(filePath);
    if (!rel || rel === 'src') return [];
    const findings: Finding[] = [];
    const top = rel.split('/')[1];
    if (!top) return [];

    if (!allowedTopLevel(top, config)) {
      findings.push(
        hit(
          'src-layout',
          'P2',
          filePath,
          `Top-level src/${top} is not a declared subdomain, platform/, shared-kernel/, main.ts, or app.module.ts.`,
          'Nest the context at src/<subdomain>/<context>/, or declare the subdomain in config.subdomains.',
          1,
        ),
      );
    } else {
      const subdomain = ownerByPath(subdomainEntries(config), filePath);
      if (subdomain) {
        const subPath = trimPath(subdomain[1].path);
        const rest = rel.startsWith(`${subPath}/`) ? rel.slice(subPath.length + 1) : '';
        if (rest && !rest.includes('/') && rest.includes('.')) {
          findings.push(
            hit(
              'src-layout',
              'P2',
              filePath,
              `${rel} sits directly in subdomain "${subdomain[0]}". A subdomain folder holds context folders, not loose files.`,
              `Move it to ${subPath}/<context>/.`,
              1,
            ),
          );
        }
      }
    }

    if (!isFirstMatch(sourceFile, project, () => true)) return findings;

    for (const [name, ctx] of contextEntries(config)) {
      if (!ctx.subdomain) continue;
      const subdomain = config.subdomains?.[ctx.subdomain];
      if (!subdomain?.path) continue;
      if (strictNested(subdomain.path, ctx.path)) continue;
      findings.push(
        hit(
          'src-layout',
          'P2',
          filePath,
          `Context "${name}" is at ${trimPath(ctx.path)}, not nested inside subdomain "${ctx.subdomain}" (${trimPath(subdomain.path)}).`,
          `Use ${trimPath(subdomain.path)}/<context>/. Contexts stay nested even when a subdomain has only one.`,
          1,
        ),
      );
    }

    return findings;
  },
};

export const layerDirectionRule: Rule = {
  id: 'layer-direction',
  name: 'Layer Direction',
  description:
    'Domain does not import application, infrastructure, presentation, Nest, TypeORM, or a validation library. Application does not import infrastructure or presentation. Presentation does not import infrastructure.',
  severity: 'P1',
  check(sourceFile: SourceFile, _project: Project, config: CheckerConfig): Finding[] {
    if (!layoutEnabled(config)) return [];
    const filePath = sourceFile.getFilePath();
    const layer = layerOf(filePath);
    if (!layer) return [];
    const findings: Finding[] = [];

    for (const imp of sourceFile.getImportDeclarations()) {
      const spec = imp.getModuleSpecifierValue();
      const line = imp.getStartLineNumber();
      if (layer === 'domain' && isDomainForbiddenPackage(spec)) {
        findings.push(
          hit(
            'layer-direction',
            'P1',
            filePath,
            `domain imports "${spec}". Domain does not import application, infrastructure, presentation, Nest, TypeORM, or a validation library.`,
            'Keep framework and validation imports in presentation or infrastructure. Domain stays plain TypeScript.',
            line,
          ),
        );
        continue;
      }
      if (!spec.startsWith('.')) continue;
      const target = layerOf(resolveImport(filePath, spec));
      if (!target || target === layer) continue;
      const forbidden =
        (layer === 'domain' && target !== 'domain') ||
        (layer === 'application' && (target === 'infrastructure' || target === 'presentation')) ||
        (layer === 'presentation' && target === 'infrastructure');
      if (!forbidden) continue;
      findings.push(
        hit(
          'layer-direction',
          'P1',
          filePath,
          `${layer} imports ${target} (${spec}).`,
          'Point the import inward: presentation to application, application to domain, infrastructure to domain ports.',
          line,
        ),
      );
    }

    return findings;
  },
};

export const ormEntityLeakRule: Rule = {
  id: 'orm-entity-leak',
  name: 'ORM Entity Leak',
  description:
    'A TypeORM @Entity class is defined or imported only under infrastructure/persistence/ or platform/database/.',
  severity: 'P1',
  check(sourceFile: SourceFile, project: Project, config: CheckerConfig): Finding[] {
    if (!layoutEnabled(config)) return [];
    const filePath = sourceFile.getFilePath();
    if (allowsOrmEntity(filePath, config)) return [];
    const findings: Finding[] = [];

    for (const cls of sourceFile.getClasses()) {
      const decorator = cls.getDecorator('Entity');
      if (!decorator) continue;
      findings.push(
        hit(
          'orm-entity-leak',
          'P1',
          filePath,
          `@Entity class ${cls.getName() ?? 'Entity'} is outside infrastructure/persistence/ and platform/database/.`,
          'Move the ORM class to infrastructure/persistence/, or to platform/database/ when it is shared infrastructure.',
          decorator.getStartLineNumber(),
        ),
      );
    }

    for (const imp of sourceFile.getImportDeclarations()) {
      const spec = imp.getModuleSpecifierValue();
      if (!spec.startsWith('.')) continue;
      const resolved = resolveImport(filePath, spec);
      const importsOrmFile = resolved.includes('.orm-entity');
      const importsEntityClass =
        !importsOrmFile &&
        project.getSourceFiles().some((file) => {
          const candidate = norm(file.getFilePath()).replace(/\.ts$/, '');
          if (candidate !== resolved && norm(file.getFilePath()) !== resolved) return false;
          return file.getClasses().some((cls) => cls.getDecorator('Entity'));
        });
      if (!importsOrmFile && !importsEntityClass) continue;
      findings.push(
        hit(
          'orm-entity-leak',
          'P1',
          filePath,
          `Imports an ORM entity from ${spec}. ORM entities stay in infrastructure/persistence/ or platform/database/.`,
          'Map to a domain object or a response DTO at the persistence boundary. Do not import the entity outward.',
          imp.getStartLineNumber(),
        ),
      );
    }

    return findings;
  },
};

export const fileRolePlacementRule: Rule = {
  id: 'file-role-placement',
  name: 'File Role Placement',
  description: 'A role suffix lives in its layer. For example, .controller.ts is presentation and .orm-entity.ts is infrastructure.',
  severity: 'P2',
  check(sourceFile: SourceFile, _project: Project, config: CheckerConfig): Finding[] {
    if (!layoutEnabled(config)) return [];
    const filePath = sourceFile.getFilePath();
    if (!relFromSrc(filePath)) return [];
    const base = path.posix.basename(norm(filePath));
    const role = ROLE_SUFFIXES.find((entry) => entry.match(base));
    if (!role) return [];
    if (role.label === '.orm-entity.ts' && allowsOrmEntity(filePath, config)) return [];
    if (layerOf(filePath) === role.layer) return [];
    const found = layerOf(filePath) ?? 'no layer folder';
    return [
      hit(
        'file-role-placement',
        'P2',
        filePath,
        `${role.label} belongs in ${role.layer}/, found in ${found}.`,
        `Move ${base} under ${role.layer}/.`,
        1,
      ),
    ];
  },
};

export const contextPublicApiRule: Rule = {
  id: 'context-public-api',
  name: 'Context Public API',
  description:
    'An allowed cross-context import goes through that context\'s public-api.ts. Other barrels are barrel-file.',
  severity: 'P1',
  check(sourceFile: SourceFile, _project: Project, config: CheckerConfig): Finding[] {
    if (!layoutEnabled(config) || !config.contexts) return [];
    const filePath = sourceFile.getFilePath();
    const owner = ownerByPath(contextEntries(config), filePath);
    if (!owner) return [];
    const allowed = new Set(owner[1].mayImport ?? []);
    const shared = config.shared ?? [];
    const findings: Finding[] = [];

    for (const imp of sourceFile.getImportDeclarations()) {
      const spec = imp.getModuleSpecifierValue();
      if (!spec.startsWith('.')) continue;
      const resolved = resolveImport(filePath, spec);
      if (shared.some((prefix) => matchesShared(resolved, prefix))) continue;
      const target = ownerByPath(contextEntries(config), resolved);
      if (!target || target[0] === owner[0]) continue;
      if (!allowed.has(target[0])) continue;
      if (isPublicApiImport(resolved, config)) continue;
      findings.push(
        hit(
          'context-public-api',
          'P1',
          filePath,
          `Context "${owner[0]}" imports "${target[0]}" via ${spec}, not ${publicApiFile(config)}.`,
          `Import from ${trimPath(target[1].path)}/${publicApiFile(config)}. Do not add another barrel.`,
          imp.getStartLineNumber(),
        ),
      );
    }

    return findings;
  },
};

function matchesShared(filePath: string, prefix: string): boolean {
  const file = norm(filePath);
  const needle = trimPath(prefix);
  return file.includes(`/${needle}/`) || file.endsWith(`/${needle}`);
}

export const folderSizeRule: Rule = {
  id: 'folder-size',
  name: 'Folder Size',
  description: 'A folder above layout.maxFilesPerFolder (default 12). Tests are not counted.',
  severity: 'P3',
  check(sourceFile: SourceFile, project: Project, config: CheckerConfig): Finding[] {
    if (!layoutEnabled(config)) return [];
    const filePath = norm(sourceFile.getFilePath());
    if (!relFromSrc(filePath) || isTestFile(filePath)) return [];
    const dir = path.posix.dirname(filePath);
    const siblings = project
      .getSourceFiles()
      .map((file) => norm(file.getFilePath()))
      .filter((candidate) => path.posix.dirname(candidate) === dir && !isTestFile(candidate));
    if (siblings.sort()[0] !== filePath) return [];
    const max = maxFilesPerFolder(config);
    if (siblings.length <= max) return [];
    const folder = relFromSrc(dir) ?? dir;
    return [
      hit(
        'folder-size',
        'P3',
        sourceFile.getFilePath(),
        `${folder} has ${siblings.length} files. The layout limit is ${max}, tests not counted.`,
        'Split by aggregate or use case. Past about ten use cases, group them under application/<aggregate>/.',
        1,
      ),
    ];
  },
};

export const barrelFileRule: Rule = {
  id: 'barrel-file',
  name: 'Barrel File',
  description: 'An index.ts under src/. Cross-context imports use public-api.ts and no other barrel.',
  severity: 'P3',
  check(sourceFile: SourceFile, _project: Project, config: CheckerConfig): Finding[] {
    if (!layoutEnabled(config)) return [];
    const filePath = sourceFile.getFilePath();
    if (!relFromSrc(filePath)) return [];
    if (path.posix.basename(norm(filePath)) !== 'index.ts') return [];
    return [
      hit(
        'barrel-file',
        'P3',
        filePath,
        'index.ts is a barrel. The only cross-context entry is public-api.ts.',
        'Delete index.ts. Re-export the context from public-api.ts.',
        1,
      ),
    ];
  },
};

export const sharedKernelPurityRule: Rule = {
  id: 'shared-kernel-purity',
  name: 'Shared Kernel Purity',
  description:
    'shared-kernel does not import a subdomain, platform, Nest, or an ORM, and stays at 10 files or fewer.',
  severity: 'P1',
  check(sourceFile: SourceFile, project: Project, config: CheckerConfig): Finding[] {
    if (!layoutEnabled(config)) return [];
    const filePath = sourceFile.getFilePath();
    const kernel = sharedKernelPath(config);
    if (!matchesShared(filePath, kernel)) return [];
    const findings: Finding[] = [];

    for (const imp of sourceFile.getImportDeclarations()) {
      const spec = imp.getModuleSpecifierValue();
      const line = imp.getStartLineNumber();
      if (isNestOrOrm(spec)) {
        findings.push(
          hit(
            'shared-kernel-purity',
            'P1',
            filePath,
            `shared-kernel imports "${spec}". The kernel stays free of subdomains, platform, Nest, and ORMs.`,
            'Move the Nest or ORM type out of the kernel. Share a plain value instead.',
            line,
          ),
        );
        continue;
      }
      if (!spec.startsWith('.')) continue;
      const resolved = resolveImport(filePath, spec);
      const subdomain = ownerByPath(subdomainEntries(config), resolved);
      if (subdomain) {
        findings.push(
          hit(
            'shared-kernel-purity',
            'P1',
            filePath,
            `shared-kernel imports subdomain "${subdomain[0]}" (${spec}).`,
            'The kernel does not depend on a subdomain. Duplicate a tiny plain type, or stop sharing it.',
            line,
          ),
        );
        continue;
      }
      if (matchesShared(resolved, platformPath(config))) {
        findings.push(
          hit(
            'shared-kernel-purity',
            'P1',
            filePath,
            `shared-kernel imports platform (${spec}).`,
            'Keep platform out of the kernel.',
            line,
          ),
        );
      }
    }

    const kernelFiles = project
      .getSourceFiles()
      .map((file) => norm(file.getFilePath()))
      .filter((candidate) => matchesShared(candidate, kernel) && !isTestFile(candidate));
    if (kernelFiles.length > 10 && kernelFiles.sort()[0] === norm(filePath)) {
      findings.push(
        hit(
          'shared-kernel-purity',
          'P1',
          filePath,
          `shared-kernel has ${kernelFiles.length} files. Keep it at 10 or fewer.`,
          'A kernel that keeps growing is a sign the shared model should be split or dropped. Record that in an ADR.',
          1,
        ),
      );
    }

    return findings;
  },
};

export const platformDomainFreeRule: Rule = {
  id: 'platform-domain-free',
  name: 'Platform Domain Free',
  description: 'platform/ does not import subdomain code.',
  severity: 'P1',
  check(sourceFile: SourceFile, _project: Project, config: CheckerConfig): Finding[] {
    if (!layoutEnabled(config)) return [];
    const filePath = sourceFile.getFilePath();
    if (!matchesShared(filePath, platformPath(config))) return [];
    const findings: Finding[] = [];

    for (const imp of sourceFile.getImportDeclarations()) {
      const spec = imp.getModuleSpecifierValue();
      if (!spec.startsWith('.')) continue;
      const subdomain = ownerByPath(subdomainEntries(config), resolveImport(filePath, spec));
      if (!subdomain) continue;
      findings.push(
        hit(
          'platform-domain-free',
          'P1',
          filePath,
          `platform/ imports subdomain "${subdomain[0]}" (${spec}).`,
          'Platform stays free of domain code. Pass a plain value in, or move the caller into the context.',
          imp.getStartLineNumber(),
        ),
      );
    }

    return findings;
  },
};

export const genericDependsOnCoreRule: Rule = {
  id: 'generic-depends-on-core',
  name: 'Generic Depends On Core',
  description: 'A generic subdomain does not import a core or supporting subdomain.',
  severity: 'P1',
  check(sourceFile: SourceFile, _project: Project, config: CheckerConfig): Finding[] {
    if (!layoutEnabled(config)) return [];
    const filePath = sourceFile.getFilePath();
    const owner = ownerByPath(subdomainEntries(config), filePath);
    if (!owner || owner[1].type !== 'generic') return [];
    const findings: Finding[] = [];

    for (const imp of sourceFile.getImportDeclarations()) {
      const spec = imp.getModuleSpecifierValue();
      if (!spec.startsWith('.')) continue;
      const target = ownerByPath(subdomainEntries(config), resolveImport(filePath, spec));
      if (!target || target[0] === owner[0]) continue;
      if (target[1].type !== 'core' && target[1].type !== 'supporting') continue;
      findings.push(
        hit(
          'generic-depends-on-core',
          'P1',
          filePath,
          `Generic subdomain "${owner[0]}" imports ${target[1].type} subdomain "${target[0]}" (${spec}).`,
          'A generic subdomain does not depend on core or supporting code. Call the other way, or share a plain value.',
          imp.getStartLineNumber(),
        ),
      );
    }

    return findings;
  },
};

export const subdomainUnclassifiedRule: Rule = {
  id: 'subdomain-unclassified',
  name: 'Subdomain Unclassified',
  description: 'A context with no subdomain, or a subdomain with no type (core, supporting, or generic).',
  severity: 'P2',
  check(sourceFile: SourceFile, project: Project, config: CheckerConfig): Finding[] {
    if (!layoutEnabled(config)) return [];
    if (!isFirstMatch(sourceFile, project, () => true)) return [];
    const filePath = sourceFile.getFilePath();
    const findings: Finding[] = [];

    for (const [name, ctx] of contextEntries(config)) {
      if (!ctx.subdomain) {
        findings.push(
          hit(
            'subdomain-unclassified',
            'P2',
            filePath,
            `Context "${name}" has no subdomain.`,
            `Set contexts.${name}.subdomain to a name in subdomains, with type core, supporting, or generic.`,
            1,
          ),
        );
        continue;
      }
      const subdomain = config.subdomains?.[ctx.subdomain];
      if (!subdomain) {
        findings.push(
          hit(
            'subdomain-unclassified',
            'P2',
            filePath,
            `Context "${name}" names subdomain "${ctx.subdomain}", which is not in subdomains.`,
            `Add subdomains.${ctx.subdomain} with a type and a path.`,
            1,
          ),
        );
        continue;
      }
      if (!isValidSubdomainType(subdomain.type)) {
        findings.push(
          hit(
            'subdomain-unclassified',
            'P2',
            filePath,
            `Subdomain "${ctx.subdomain}" has no type.`,
            'Set type to core, supporting, or generic.',
            1,
          ),
        );
      }
    }

    for (const [name, subdomain] of subdomainEntries(config)) {
      if (isValidSubdomainType(subdomain.type)) continue;
      const already = findings.some((item) => item.message.includes(`Subdomain "${name}"`));
      if (already) continue;
      findings.push(
        hit(
          'subdomain-unclassified',
          'P2',
          filePath,
          `Subdomain "${name}" has no type.`,
          'Set type to core, supporting, or generic.',
          1,
        ),
      );
    }

    return findings;
  },
};

export const layoutRules: Rule[] = [
  srcLayoutRule,
  layerDirectionRule,
  ormEntityLeakRule,
  fileRolePlacementRule,
  contextPublicApiRule,
  folderSizeRule,
  barrelFileRule,
  sharedKernelPurityRule,
  platformDomainFreeRule,
  genericDependsOnCoreRule,
  subdomainUnclassifiedRule,
];
