import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Project } from 'ts-morph';
import { afterEach, describe, expect, it } from 'vitest';
import { check, listRules } from '../src/index.js';
import { rules } from '../src/rules/index.js';
import type { CheckerConfig, Finding } from '../src/types.js';

const LAYOUT_IDS = [
  'src-layout',
  'layer-direction',
  'orm-entity-leak',
  'file-role-placement',
  'context-public-api',
  'folder-size',
  'barrel-file',
  'shared-kernel-purity',
  'platform-domain-free',
  'generic-depends-on-core',
  'subdomain-unclassified',
];

const v2: CheckerConfig = {
  layout: {
    platform: 'src/platform',
    sharedKernel: 'src/shared-kernel',
    maxFilesPerFolder: 12,
    publicApiFile: 'public-api.ts',
  },
  shared: ['src/platform'],
  subdomains: {
    billing: { type: 'core', path: 'src/billing' },
    tenancy: { type: 'supporting', path: 'src/tenancy' },
    identity: { type: 'generic', path: 'src/identity' },
    notifications: { type: 'generic', path: 'src/notifications' },
  },
  contexts: {
    billing: {
      subdomain: 'billing',
      path: 'src/billing/billing',
      presets: ['ddd'],
      mayImport: ['tenancy'],
      dependsOn: [{ context: 'tenancy', relationship: 'customer-supplier' }],
    },
    tenancy: { subdomain: 'tenancy', path: 'src/tenancy/tenancy' },
    identity: {
      subdomain: 'identity',
      path: 'src/identity/identity',
      mayImport: ['billing', 'notifications'],
    },
    notifications: { subdomain: 'notifications', path: 'src/notifications/notifications' },
  },
};

function analyze(filePath: string, text: string, config: CheckerConfig = v2): Finding[] {
  const project = new Project({
    compilerOptions: { strict: true },
    skipFileDependencyResolution: true,
    useInMemoryFileSystem: true,
  });
  const sourceFile = project.createSourceFile(filePath, text);
  return rules.flatMap((rule) => rule.check(sourceFile, project, config));
}

function ids(findings: Finding[]): string[] {
  return [...new Set(findings.map((finding) => finding.rule))].sort();
}

function layoutIds(findings: Finding[]): string[] {
  return ids(findings).filter((id) => LAYOUT_IDS.includes(id));
}

describe('layout rule catalogue', () => {
  it('registers the layout set with the proposal severities', () => {
    const byId = new Map(listRules().map((rule) => [rule.id, rule.severity]));
    expect(byId.get('src-layout')).toBe('P2');
    expect(byId.get('layer-direction')).toBe('P1');
    expect(byId.get('orm-entity-leak')).toBe('P1');
    expect(byId.get('file-role-placement')).toBe('P2');
    expect(byId.get('context-public-api')).toBe('P1');
    expect(byId.get('folder-size')).toBe('P3');
    expect(byId.get('barrel-file')).toBe('P3');
    expect(byId.get('shared-kernel-purity')).toBe('P1');
    expect(byId.get('platform-domain-free')).toBe('P1');
    expect(byId.get('generic-depends-on-core')).toBe('P1');
    expect(byId.get('subdomain-unclassified')).toBe('P2');
  });
});

describe('src-layout', () => {
  it('flags a top-level folder that is not a subdomain, platform, or shared kernel', () => {
    const findings = analyze('/app/src/legacy/foo.ts', 'export const foo = 1;\n');
    expect(layoutIds(findings)).toEqual(['src-layout']);
    expect(findings.some((finding) => finding.message.includes('src/legacy'))).toBe(true);
  });

  it('flags a loose file directly in a subdomain folder', () => {
    const findings = analyze('/app/src/billing/notes.ts', 'export const notes = 1;\n');
    expect(layoutIds(findings)).toEqual(['src-layout']);
    expect(findings.some((finding) => finding.message.includes('loose') || finding.message.includes('directly'))).toBe(true);
  });

  it('flags a context whose path is the subdomain path', () => {
    const flat: CheckerConfig = {
      ...v2,
      contexts: {
        billing: { subdomain: 'billing', path: 'src/billing', presets: ['ddd'] },
      },
    };
    const findings = analyze('/app/src/billing/billing/domain/invoice.ts', 'export class Invoice {}\n', flat);
    expect(layoutIds(findings)).toContain('src-layout');
    expect(findings.some((finding) => finding.message.includes('not nested'))).toBe(true);
  });

  it('accepts a context nested inside its subdomain, plus platform and main', () => {
    expect(layoutIds(analyze('/app/src/billing/billing/domain/invoice.ts', 'export class Invoice {}\n'))).not.toContain('src-layout');
    expect(layoutIds(analyze('/app/src/platform/config/config.ts', 'export const port = 3000;\n'))).not.toContain('src-layout');
    expect(layoutIds(analyze('/app/src/main.ts', 'export function bootstrap() {}\n'))).not.toContain('src-layout');
  });
});

describe('layer-direction', () => {
  it('flags domain imports of Nest, application, and a supporting context with no ddd preset', () => {
    const nest = analyze(
      '/app/src/tenancy/tenancy/domain/membership.ts',
      `import { Injectable } from '@nestjs/common';\nexport class Membership {}\n`,
    );
    expect(ids(nest)).toContain('layer-direction');
    expect(v2.contexts?.tenancy?.presets).toBeUndefined();

    const outward = analyze(
      '/app/src/billing/billing/domain/invoice.ts',
      `import { Issue } from '../application/issue';\nexport class Invoice {}\n`,
    );
    expect(ids(outward)).toEqual(['layer-direction']);

    const application = analyze(
      '/app/src/billing/billing/application/issue.ts',
      `import { Mail } from '../infrastructure/mail.adapter';\nexport class Issue {}\n`,
    );
    expect(ids(application)).toEqual(['layer-direction']);

    const presentation = analyze(
      '/app/src/billing/billing/presentation/billing.controller.ts',
      `import { Mail } from '../infrastructure/mail.adapter';\n@Controller()\nexport class BillingController {}\n`,
    );
    expect(ids(presentation)).toContain('layer-direction');
  });

  it('accepts inward imports and a domain file that stays in the domain', () => {
    const domain = analyze(
      '/app/src/billing/billing/domain/invoice.ts',
      `import { Money } from './money';\nexport class Invoice {}\n`,
    );
    expect(ids(domain)).not.toContain('layer-direction');

    const application = analyze(
      '/app/src/billing/billing/application/issue.ts',
      `import { Invoice } from '../domain/invoice';\nexport class Issue {}\n`,
    );
    expect(ids(application)).not.toContain('layer-direction');

    const presentation = analyze(
      '/app/src/billing/billing/presentation/billing.controller.ts',
      `import { Issue } from '../application/issue';\n@Controller()\n@UseGuards(AuthGuard)\nexport class BillingController {}\n`,
    );
    expect(ids(presentation)).not.toContain('layer-direction');
  });
});

describe('orm-entity-leak', () => {
  it('flags an @Entity class and an import outside persistence', () => {
    const defined = analyze(
      '/app/src/billing/billing/domain/invoice.ts',
      `@Entity()\nexport class InvoiceOrmEntity {}\n`,
    );
    expect(ids(defined)).toEqual(['orm-entity-leak']);

    const imported = analyze(
      '/app/src/billing/billing/presentation/billing.controller.ts',
      `import { InvoiceOrmEntity } from '../infrastructure/persistence/invoice.orm-entity';\nexport class BillingController {}\n`,
    );
    expect(ids(imported)).toContain('orm-entity-leak');
  });

  it('accepts an entity under infrastructure/persistence or platform/database', () => {
    const persistence = analyze(
      '/app/src/billing/billing/infrastructure/persistence/invoice.orm-entity.ts',
      `import { Line } from './line.orm-entity';\n@Entity()\nexport class InvoiceOrmEntity {}\n`,
    );
    expect(ids(persistence)).not.toContain('orm-entity-leak');

    const database = analyze(
      '/app/src/platform/database/base.entity.ts',
      `@Entity()\nexport class BaseEntity {}\n`,
    );
    expect(ids(database)).not.toContain('orm-entity-leak');
  });
});

describe('file-role-placement', () => {
  it('flags a controller and an orm entity in the wrong layer', () => {
    const controller = analyze(
      '/app/src/billing/billing/domain/invoice.controller.ts',
      'export class InvoiceController {}\n',
    );
    expect(ids(controller)).toContain('file-role-placement');

    const entity = analyze(
      '/app/src/billing/billing/application/invoice.orm-entity.ts',
      'export class InvoiceOrmEntity {}\n',
    );
    expect(ids(entity)).toContain('file-role-placement');
  });

  it('accepts a controller in presentation and an orm entity in infrastructure', () => {
    const controller = analyze(
      '/app/src/billing/billing/presentation/billing.controller.ts',
      '@Controller()\n@UseGuards(AuthGuard)\nexport class BillingController {}\n',
    );
    expect(ids(controller)).not.toContain('file-role-placement');

    const entity = analyze(
      '/app/src/billing/billing/infrastructure/persistence/invoice.orm-entity.ts',
      'export class InvoiceOrmEntity {}\n',
    );
    expect(ids(entity)).not.toContain('file-role-placement');
  });
});

describe('context-public-api', () => {
  it('flags an allowed import that skips public-api.ts', () => {
    const findings = analyze(
      '/app/src/billing/billing/application/issue.ts',
      `import { Open } from '../../../tenancy/tenancy/application/open';\nexport class Issue {}\n`,
    );
    expect(ids(findings)).toEqual(['context-public-api']);
  });

  it('accepts public-api.ts and stays quiet when the import is not allowed', () => {
    const throughApi = analyze(
      '/app/src/billing/billing/application/issue.ts',
      `import { Open } from '../../../tenancy/tenancy/public-api';\nexport class Issue {}\n`,
    );
    expect(ids(throughApi)).not.toContain('context-public-api');

    const blocked = analyze(
      '/app/src/tenancy/tenancy/application/open.ts',
      `import { Invoice } from '../../../billing/billing/domain/invoice';\nexport class Open {}\n`,
    );
    expect(ids(blocked)).not.toContain('context-public-api');
    expect(ids(blocked)).toContain('cross-context-import');
  });
});

describe('barrel-file', () => {
  it('flags index.ts under src and accepts public-api.ts', () => {
    expect(ids(analyze('/app/src/billing/billing/index.ts', 'export { Invoice } from "./domain/invoice";\n'))).toContain(
      'barrel-file',
    );
    expect(
      ids(analyze('/app/src/billing/billing/public-api.ts', 'export { Issue } from "./application/issue";\n')),
    ).not.toContain('barrel-file');
  });
});

describe('platform-domain-free', () => {
  it('flags platform importing a subdomain and accepts a platform-local import', () => {
    const leak = analyze(
      '/app/src/platform/http/filter.ts',
      `import { Issue } from '../../billing/billing/public-api';\nexport class Filter {}\n`,
    );
    expect(ids(leak)).toEqual(['platform-domain-free']);

    const local = analyze(
      '/app/src/platform/http/filter.ts',
      `import { pipe } from './pipe';\nexport class Filter {}\n`,
    );
    expect(ids(local)).not.toContain('platform-domain-free');
  });
});

describe('generic-depends-on-core', () => {
  it('flags a generic subdomain importing core, and accepts core importing supporting or generic importing generic', () => {
    const genericToCore = analyze(
      '/app/src/identity/identity/application/register.ts',
      `import { Issue } from '../../../billing/billing/public-api';\nexport class Register {}\n`,
    );
    expect(ids(genericToCore)).toEqual(['generic-depends-on-core']);

    const coreToSupporting = analyze(
      '/app/src/billing/billing/application/issue.ts',
      `import { Open } from '../../../tenancy/tenancy/public-api';\nexport class Issue {}\n`,
    );
    expect(ids(coreToSupporting)).not.toContain('generic-depends-on-core');

    const genericToGeneric = analyze(
      '/app/src/identity/identity/application/register.ts',
      `import { Send } from '../../../notifications/notifications/public-api';\nexport class Register {}\n`,
    );
    expect(ids(genericToGeneric)).not.toContain('generic-depends-on-core');
  });
});

describe('shared-kernel-purity', () => {
  it('flags Nest, a subdomain, and platform', () => {
    expect(
      ids(analyze('/app/src/shared-kernel/actor.ts', `import { Injectable } from '@nestjs/common';\nexport class Actor {}\n`)),
    ).toContain('shared-kernel-purity');
    expect(
      ids(analyze('/app/src/shared-kernel/actor.ts', `import { Invoice } from '../billing/billing/public-api';\nexport class Actor {}\n`)),
    ).toContain('shared-kernel-purity');
    expect(
      ids(analyze('/app/src/shared-kernel/actor.ts', `import { port } from '../platform/config/config';\nexport class Actor {}\n`)),
    ).toContain('shared-kernel-purity');
  });

  it('accepts a plain type inside the kernel', () => {
    expect(ids(analyze('/app/src/shared-kernel/actor.ts', `import { Id } from './id';\nexport class Actor {}\n`))).not.toContain(
      'shared-kernel-purity',
    );
  });
});

describe('subdomain-unclassified', () => {
  it('flags a context with no subdomain and a subdomain with no type', () => {
    const config = {
      subdomains: {
        billing: { type: 'core', path: 'src/billing' },
        misc: { path: 'src/misc' },
      },
      contexts: {
        billing: { path: 'src/billing/billing' },
      },
    } as CheckerConfig;
    const findings = analyze('/app/src/billing/billing/domain/invoice.ts', 'export class Invoice {}\n', config);
    const messages = findings.filter((finding) => finding.rule === 'subdomain-unclassified').map((finding) => finding.message);
    expect(messages.some((message) => message.includes('no subdomain'))).toBe(true);
    expect(messages.some((message) => message.includes('no type'))).toBe(true);
  });

  it('accepts classified subdomains', () => {
    expect(
      ids(analyze('/app/src/billing/billing/domain/invoice.ts', 'export class Invoice {}\n')),
    ).not.toContain('subdomain-unclassified');
  });
});

describe('layout rules on the pre-layout config', () => {
  const roots: string[] = [];

  afterEach(async () => {
    await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
  });

  it('does not flag a flat tree when subdomains is absent', () => {
    const old: CheckerConfig = {
      shared: ['src/shared', 'src/config'],
      contexts: {
        billing: { path: 'src/billing', mayImport: ['tenancy'] },
        tenancy: { path: 'src/tenancy', mayImport: [] },
      },
    };
    const controller = analyze(
      '/app/src/billing/invoice.controller.ts',
      `@Controller()\nexport class InvoiceController {}\n`,
      old,
    );
    const entity = analyze(
      '/app/src/billing/invoice.entity.ts',
      `@Entity()\nexport class InvoiceEntity {}\n`,
      old,
    );
    const barrel = analyze('/app/src/billing/index.ts', 'export { InvoiceEntity } from "./invoice.entity";\n', old);
    expect(layoutIds(controller)).toEqual([]);
    expect(layoutIds(entity)).toEqual([]);
    expect(layoutIds(barrel)).toEqual([]);
  });

  it('prints an info note and no layout findings for a v1 project', async () => {
    const root = await mkdtemp(path.join(tmpdir(), 'nestwise-v1-'));
    roots.push(root);
    await mkdir(path.join(root, 'src', 'billing'), { recursive: true });
    await writeFile(
      path.join(root, 'nestwise.config.json'),
      JSON.stringify({
        shared: ['src/shared'],
        contexts: { billing: { path: 'src/billing', mayImport: [] } },
      }),
    );
    await writeFile(
      path.join(root, 'src', 'billing', 'invoice.controller.ts'),
      `@Controller()\n@UseGuards(AuthGuard)\nexport class InvoiceController {}\n`,
    );
    await writeFile(
      path.join(root, 'src', 'billing', 'index.ts'),
      'export class Invoice {}\n',
    );
    await writeFile(
      path.join(root, 'src', 'billing', 'invoice.entity.ts'),
      '@Entity()\nexport class InvoiceEntity {}\n',
    );

    const result = await check({ root, quiet: true });
    expect(result.findings.map((finding) => finding.rule).filter((id) => LAYOUT_IDS.includes(id))).toEqual([]);
    expect(result.notes).toEqual([
      'Layout rules skipped: this config has no subdomains key, so it is the pre-layout format. Add subdomains to turn them on. This note is not a finding.',
    ]);
  });

  it('does not note a project that opted into subdomains', async () => {
    const root = await mkdtemp(path.join(tmpdir(), 'nestwise-v2-note-'));
    roots.push(root);
    await mkdir(path.join(root, 'src', 'billing', 'billing', 'domain'), { recursive: true });
    await writeFile(path.join(root, 'nestwise.config.json'), JSON.stringify(v2));
    await writeFile(path.join(root, 'src', 'billing', 'billing', 'domain', 'invoice.ts'), 'export class Invoice {}\n');
    const result = await check({ root, quiet: true });
    expect(result.notes).toEqual([]);
    expect(result.findings).toEqual([]);
  });
});

describe('folder-size and shared-kernel file count', () => {
  const roots: string[] = [];

  afterEach(async () => {
    await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
  });

  async function projectWith(files: string[]): Promise<string> {
    const root = await mkdtemp(path.join(tmpdir(), 'nestwise-layout-'));
    roots.push(root);
    await writeFile(path.join(root, 'nestwise.config.json'), JSON.stringify(v2));
    for (const file of files) {
      const absolute = path.join(root, file);
      await mkdir(path.dirname(absolute), { recursive: true });
      await writeFile(absolute, 'export const n = 1;\n');
    }
    return root;
  }

  it('flags a folder over the limit and ignores specs', async () => {
    const over = await projectWith([
      ...Array.from({ length: 13 }, (_, index) => `src/billing/billing/application/case-${index}.ts`),
      'src/billing/billing/application/case.spec.ts',
    ]);
    const overResult = await check({
      root: over,
      quiet: true,
      files: [
        ...Array.from({ length: 13 }, (_, index) => path.join(over, `src/billing/billing/application/case-${index}.ts`)),
        path.join(over, 'src/billing/billing/application/case.spec.ts'),
      ],
    });
    const size = overResult.findings.filter((finding) => finding.rule === 'folder-size');
    expect(size).toHaveLength(1);
    expect(size[0]?.message).toContain('13 files');
    expect(size[0]?.message).toContain('tests not counted');

    const under = await projectWith([
      ...Array.from({ length: 12 }, (_, index) => `src/billing/billing/application/case-${index}.ts`),
      'src/billing/billing/application/case.spec.ts',
    ]);
    const underResult = await check({
      root: under,
      quiet: true,
      files: [
        ...Array.from({ length: 12 }, (_, index) => path.join(under, `src/billing/billing/application/case-${index}.ts`)),
        path.join(under, 'src/billing/billing/application/case.spec.ts'),
      ],
    });
    expect(underResult.findings.filter((finding) => finding.rule === 'folder-size')).toEqual([]);
  });

  it('warns when shared-kernel grows past 10 files', async () => {
    const over = await projectWith(Array.from({ length: 11 }, (_, index) => `src/shared-kernel/type-${index}.ts`));
    const overResult = await check({ root: over, quiet: true });
    const purity = overResult.findings.filter((finding) => finding.rule === 'shared-kernel-purity');
    expect(purity).toHaveLength(1);
    expect(purity[0]?.message).toContain('11 files');

    const under = await projectWith(Array.from({ length: 10 }, (_, index) => `src/shared-kernel/type-${index}.ts`));
    const underResult = await check({ root: under, quiet: true });
    expect(underResult.findings.filter((finding) => finding.rule === 'shared-kernel-purity')).toEqual([]);
  });
});
