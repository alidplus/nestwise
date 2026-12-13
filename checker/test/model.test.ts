import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Project } from 'ts-morph';
import { afterEach, describe, expect, it } from 'vitest';
import { check, listRules } from '../src/index.js';
import { rules } from '../src/rules/index.js';
import type { CheckerConfig, Finding } from '../src/types.js';

const MODEL_IDS = [
  'primitive-money',
  'primitive-id',
  'aggregate-construction',
  'multi-aggregate-transaction',
  'repository-non-root',
  'repository-owns-transaction',
  'glossary-drift',
  'undeclared-relationship',
  'relationship-violation',
  'missing-contract-test',
  'event-naming',
];

const roots: string[] = [];

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

function analyze(filePath: string, text: string, config: CheckerConfig): Finding[] {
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

function modelIds(findings: Finding[]): string[] {
  return ids(findings).filter((id) => MODEL_IDS.includes(id));
}

function dddConfig(): CheckerConfig {
  return {
    subdomains: {
      billing: { type: 'core', path: 'src/billing' },
      tenancy: { type: 'supporting', path: 'src/tenancy' },
    },
    contexts: {
      billing: {
        subdomain: 'billing',
        path: 'src/billing/billing',
        presets: ['ddd'],
        aggregates: {
          Invoice: { orm: ['InvoiceOrmEntity'] },
          Payment: { orm: ['PaymentOrmEntity'] },
        },
        mayImport: ['tenancy'],
        dependsOn: [{ context: 'tenancy', relationship: 'customer-supplier' }],
      },
      tenancy: { subdomain: 'tenancy', path: 'src/tenancy/tenancy' },
    },
  };
}

function staysSilent(file: string, text: string, firing: CheckerConfig): void {
  const withoutPreset: CheckerConfig = {
    ...firing,
    contexts: Object.fromEntries(
      Object.entries(firing.contexts ?? {}).map(([name, ctx]) => [name, { ...ctx, presets: undefined }]),
    ),
  };
  const withoutSubdomains: CheckerConfig = { ...firing, subdomains: undefined };
  expect(modelIds(analyze(file, text, withoutPreset))).toEqual([]);
  expect(modelIds(analyze(file, text, withoutSubdomains))).toEqual([]);
}

const GLOSSARY = `# Domain

| Term | Code name | Meaning | Forbidden synonyms |
| --- | --- | --- | --- |
| Invoice | Invoice | a request for payment | bill, none, id |
`;

describe('model rule catalogue', () => {
  it('registers the model set with the proposal severities', () => {
    const byId = new Map(listRules().map((rule) => [rule.id, rule.severity]));
    expect(byId.get('primitive-money')).toBe('P2');
    expect(byId.get('primitive-id')).toBe('P3');
    expect(byId.get('aggregate-construction')).toBe('P2');
    expect(byId.get('multi-aggregate-transaction')).toBe('P2');
    expect(byId.get('repository-non-root')).toBe('P2');
    expect(byId.get('repository-owns-transaction')).toBe('P2');
    expect(byId.get('glossary-drift')).toBe('P3');
    expect(byId.get('undeclared-relationship')).toBe('P3');
    expect(byId.get('relationship-violation')).toBe('P1');
    expect(byId.get('missing-contract-test')).toBe('P3');
    expect(byId.get('event-naming')).toBe('P3');
    expect(listRules().filter((rule) => MODEL_IDS.includes(rule.id))).toHaveLength(MODEL_IDS.length);
  });
});

describe('primitive-money', () => {
  const file = '/app/src/billing/billing/domain/invoice.ts';
  const bad = 'export class Invoice { totalCents: number; amount: string; }\n';
  const config = dddConfig();

  it('flags a money-named domain field typed number or string', () => {
    expect(modelIds(analyze(file, bad, config))).toContain('primitive-money');
    staysSilent(file, bad, config);
  });

  it('accepts a value object and ignores the same field outside domain', () => {
    expect(modelIds(analyze(file, 'export class Invoice { total: Money; }\n', config))).not.toContain('primitive-money');
    const application = '/app/src/billing/billing/application/issue.ts';
    expect(modelIds(analyze(application, bad, config))).not.toContain('primitive-money');
  });
});

describe('primitive-id', () => {
  const file = '/app/src/billing/billing/domain/invoice.ts';
  const bad = 'export class Invoice { customerId: string; }\n';
  const optedIn: CheckerConfig = { ...dddConfig(), layout: { primitiveIds: true } };

  it('flags a string id only when layout.primitiveIds is true', () => {
    expect(modelIds(analyze(file, bad, optedIn))).toContain('primitive-id');
    expect(modelIds(analyze(file, bad, dddConfig()))).not.toContain('primitive-id');
    staysSilent(file, bad, optedIn);
  });

  it('accepts a branded id', () => {
    expect(modelIds(analyze(file, 'export class Invoice { customerId: CustomerId; }\n', optedIn))).not.toContain(
      'primitive-id',
    );
  });
});

describe('aggregate-construction', () => {
  const file = '/app/src/billing/billing/domain/invoice.ts';
  const bad = 'export class Invoice {}\n';
  const config = dddConfig();

  it('flags a configured root with a public constructor', () => {
    expect(modelIds(analyze(file, bad, config))).toContain('aggregate-construction');
    expect(modelIds(analyze(file, 'export class Invoice { constructor() {} }\n', config))).toContain(
      'aggregate-construction',
    );
    staysSilent(file, bad, config);
  });

  it('accepts a private constructor with create and rehydrate, and ignores other classes', () => {
    const clean = `export class Invoice {
      private constructor(readonly id: string) {}
      static create(): Invoice { return new Invoice('1'); }
      static rehydrate(): Invoice { return new Invoice('1'); }
    }\n`;
    expect(modelIds(analyze(file, clean, config))).not.toContain('aggregate-construction');
    expect(modelIds(analyze(file, 'export class Money {}\n', config))).not.toContain('aggregate-construction');
    const bare = dddConfig();
    bare.contexts!.billing!.aggregates = undefined;
    expect(modelIds(analyze(file, bad, bare))).not.toContain('aggregate-construction');
  });
});

describe('multi-aggregate-transaction', () => {
  const file = '/app/src/billing/billing/application/issue.ts';
  const bad = `export class IssueInvoice {
    run(manager: { transaction: (fn: () => void) => void }) {
      manager.transaction(() => {
        const invoice = new InvoiceOrmEntity();
        const payment = new PaymentOrmEntity();
        return invoice && payment;
      });
    }
  }\n`;
  const config = dddConfig();

  it('flags one transaction that writes two aggregates', () => {
    expect(modelIds(analyze(file, bad, config))).toContain('multi-aggregate-transaction');
    staysSilent(file, bad, config);
  });

  it('accepts one aggregate, including two ORM names of that aggregate', () => {
    const one = bad.replace('const payment = new PaymentOrmEntity();\n        return invoice && payment;', 'return invoice;');
    expect(modelIds(analyze(file, one, config))).not.toContain('multi-aggregate-transaction');
    const same = dddConfig();
    same.contexts!.billing!.aggregates = { Invoice: { orm: ['InvoiceOrmEntity', 'InvoiceLineOrmEntity'] } };
    const both = `export class IssueInvoice {
      run(manager: { transaction: (fn: () => void) => void }) {
        manager.transaction(() => {
          const invoice = new InvoiceOrmEntity();
          const line = new InvoiceLineOrmEntity();
          return invoice && line;
        });
      }
    }\n`;
    expect(modelIds(analyze(file, both, same))).not.toContain('multi-aggregate-transaction');
  });

  it('suppresses the finding only when an ignore cites an ADR', async () => {
    const cited = {
      ...config,
      ignores: [{ rule: 'multi-aggregate-transaction', reason: 'ADR 4 allows one commit for this pair' }],
    };
    const bare = { ...config, ignores: [{ rule: 'multi-aggregate-transaction' }] };
    expect(modelIds(analyze(file, bad, cited))).not.toContain('multi-aggregate-transaction');
    expect(modelIds(analyze(file, bad, bare))).toContain('multi-aggregate-transaction');

    const root = await mkdtemp(path.join(tmpdir(), 'nestwise-model-tx-'));
    roots.push(root);
    await mkdir(path.join(root, 'src', 'billing', 'billing', 'application'), { recursive: true });
    await writeFile(path.join(root, 'src', 'billing', 'billing', 'application', 'issue.ts'), bad);
    await writeFile(
      path.join(root, 'nestwise.config.json'),
      JSON.stringify({ ...bare, ignores: [{ rule: 'multi-aggregate-transaction', reason: 'not recorded' }] }),
    );
    const open = await check({ root, quiet: true });
    expect(open.findings.map((finding) => finding.rule)).toContain('multi-aggregate-transaction');

    await writeFile(
      path.join(root, 'nestwise.config.json'),
      JSON.stringify({
        ...bare,
        ignores: [{ rule: 'multi-aggregate-transaction', reason: 'see docs/decisions/0004-one-commit.md' }],
      }),
    );
    const closed = await check({ root, quiet: true });
    expect(closed.findings.map((finding) => finding.rule)).not.toContain('multi-aggregate-transaction');
  });
});

describe('repository-non-root', () => {
  const badFile = '/app/src/billing/billing/domain/money.repository.ts';
  const bad = 'export class MoneyRepository {}\n';
  const config = dddConfig();

  it('flags a repository that is not a configured root', () => {
    expect(modelIds(analyze(badFile, bad, config))).toContain('repository-non-root');
    staysSilent(badFile, bad, config);
  });

  it('accepts the root, including a typeorm adapter name', () => {
    const port = '/app/src/billing/billing/domain/invoice.repository.ts';
    const adapter = '/app/src/billing/billing/infrastructure/persistence/typeorm-invoice.repository.ts';
    expect(modelIds(analyze(port, 'export class InvoiceRepository {}\n', config))).not.toContain('repository-non-root');
    expect(modelIds(analyze(adapter, 'export class TypeormInvoiceRepository {}\n', config))).not.toContain(
      'repository-non-root',
    );
    const bare = dddConfig();
    bare.contexts!.billing!.aggregates = undefined;
    expect(modelIds(analyze(badFile, bad, bare))).not.toContain('repository-non-root');
  });
});

describe('repository-owns-transaction', () => {
  const file = '/app/src/billing/billing/infrastructure/persistence/typeorm-invoice.repository.ts';
  const bad = `export class TypeormInvoiceRepository {
    save(manager: { transaction: (fn: () => void) => void }) {
      manager.transaction(() => undefined);
    }
  }\n`;
  const config = dddConfig();

  it('flags a repository adapter that opens a transaction', () => {
    expect(modelIds(analyze(file, bad, config))).toContain('repository-owns-transaction');
    staysSilent(file, bad, config);
  });

  it('accepts an adapter that only saves, and a domain port', () => {
    expect(
      modelIds(analyze(file, 'export class TypeormInvoiceRepository { save() { return this.rows.save(); } }\n', config)),
    ).not.toContain('repository-owns-transaction');
    const port = '/app/src/billing/billing/domain/invoice.repository.ts';
    expect(modelIds(analyze(port, bad, config))).not.toContain('repository-owns-transaction');
  });
});

describe('glossary-drift', () => {
  const badFileName = 'bill.ts';
  const bad = 'export class Bill {}\n';

  async function withGlossary(): Promise<{ root: string; file: string }> {
    const root = await mkdtemp(path.join(tmpdir(), 'nestwise-model-glossary-'));
    roots.push(root);
    await writeFile(path.join(root, 'DOMAIN.md'), GLOSSARY);
    const file = path.join(root, 'src', 'billing', 'billing', 'domain', badFileName);
    return { root, file };
  }

  it('flags a forbidden synonym used as a whole token', async () => {
    const { file } = await withGlossary();
    const config = dddConfig();
    expect(modelIds(analyze(file, bad, config))).toContain('glossary-drift');
    const route = file.replace(/domain\/bill\.ts$/, 'presentation/invoices.controller.ts');
    expect(
      modelIds(analyze(route, `@Controller('bill')\nexport class InvoicesController {}\n`, config)),
    ).toContain('glossary-drift');
    const table = file.replace(/domain\/bill\.ts$/, 'infrastructure/persistence/invoice.orm-entity.ts');
    expect(modelIds(analyze(table, `@Entity('bill')\nexport class InvoiceOrmEntity {}\n`, config))).toContain(
      'glossary-drift',
    );
    staysSilent(file, bad, config);
  });

  it('accepts the code name and does not match a longer word or a missing glossary', async () => {
    const { root, file } = await withGlossary();
    const config = dddConfig();
    const invoice = file.replace(/bill\.ts$/, 'invoice.ts');
    expect(modelIds(analyze(invoice, 'export class Invoice {}\n', config))).not.toContain('glossary-drift');
    const billing = file.replace(/bill\.ts$/, 'billing.ts');
    expect(modelIds(analyze(billing, 'export class Billing {}\n', config))).not.toContain('glossary-drift');
    await rm(path.join(root, 'DOMAIN.md'));
    expect(modelIds(analyze(file, bad, config))).not.toContain('glossary-drift');
  });
});

describe('undeclared-relationship', () => {
  const file = '/app/src/billing/billing/domain/note.ts';
  const text = 'export class Note {}\n';
  const config = dddConfig();
  config.contexts!.billing!.dependsOn = undefined;

  it('flags a mayImport entry with no relationship', () => {
    expect(modelIds(analyze(file, text, config))).toContain('undeclared-relationship');
    staysSilent(file, text, config);
  });

  it('accepts a dependsOn entry that covers the import', () => {
    const declared = dddConfig();
    expect(modelIds(analyze(file, text, declared))).not.toContain('undeclared-relationship');
  });
});

describe('relationship-violation', () => {
  const domain = '/app/src/billing/billing/domain/invoice.ts';
  const application = '/app/src/billing/billing/application/issue.ts';
  const text = `import { Open } from '../../../tenancy/tenancy/public-api';\nexport class Invoice {}\n`;
  const config = dddConfig();

  it('flags an upstream import from a layer the relationship forbids', () => {
    expect(modelIds(analyze(domain, text, config))).toContain('relationship-violation');
    const acl = dddConfig();
    acl.contexts!.billing!.dependsOn = [{ context: 'tenancy', relationship: 'anticorruption-layer' }];
    expect(modelIds(analyze(application, text, acl))).toContain('relationship-violation');
    const apart = dddConfig();
    apart.contexts!.tenancy = {
      subdomain: 'tenancy',
      path: 'src/tenancy/tenancy',
      presets: ['ddd'],
      dependsOn: [{ context: 'billing', relationship: 'separate-ways' }],
    };
    const tenancy = '/app/src/tenancy/tenancy/domain/membership.ts';
    const inward = `import { Invoice } from '../../../billing/billing/public-api';\nexport class Membership {}\n`;
    expect(modelIds(analyze(tenancy, inward, apart))).toContain('relationship-violation');
    staysSilent(domain, text, config);
  });

  it('accepts customer-supplier in application, and conformist in domain', () => {
    expect(modelIds(analyze(application, text, config))).not.toContain('relationship-violation');
    const conformist = dddConfig();
    conformist.contexts!.billing!.dependsOn = [{ context: 'tenancy', relationship: 'conformist' }];
    expect(modelIds(analyze(domain, text, conformist))).not.toContain('relationship-violation');
  });
});

describe('missing-contract-test', () => {
  const text = 'export class Note {}\n';
  const config = dddConfig();

  async function tree(writeSpec: boolean): Promise<string> {
    const root = await mkdtemp(path.join(tmpdir(), 'nestwise-model-contract-'));
    roots.push(root);
    const upstream = path.join(root, 'src', 'tenancy', 'tenancy');
    await mkdir(upstream, { recursive: true });
    await mkdir(path.join(root, 'src', 'billing', 'billing', 'domain'), { recursive: true });
    if (writeSpec) {
      await writeFile(path.join(upstream, 'tenancy.contract.spec.ts'), 'export {};\n');
    }
    return path.join(root, 'src', 'billing', 'billing', 'domain', 'note.ts');
  }

  it('flags a customer-supplier pair whose upstream folder has no contract spec', async () => {
    const file = await tree(false);
    expect(modelIds(analyze(file, text, config))).toContain('missing-contract-test');
    staysSilent(file, text, config);
  });

  it('accepts a contract spec, and stays quiet when the upstream folder does not exist', async () => {
    const file = await tree(true);
    expect(modelIds(analyze(file, text, config))).not.toContain('missing-contract-test');
    const root = await mkdtemp(path.join(tmpdir(), 'nestwise-model-noupstream-'));
    roots.push(root);
    const missing = path.join(root, 'src', 'billing', 'billing', 'domain', 'note.ts');
    expect(modelIds(analyze(missing, text, config))).not.toContain('missing-contract-test');
  });
});

describe('event-naming', () => {
  const badFile = '/app/src/billing/billing/domain/invoice/events/issue-invoice.ts';
  const bad = 'export class IssueInvoice {}\n';
  const config = dddConfig();

  it('flags a domain event whose last token is not past tense', () => {
    expect(modelIds(analyze(badFile, bad, config))).toContain('event-naming');
    staysSilent(badFile, bad, config);
  });

  it('accepts a past-tense event and ignores the same name outside events', () => {
    const clean = '/app/src/billing/billing/domain/invoice/events/invoice-issued.ts';
    expect(modelIds(analyze(clean, 'export class InvoiceIssued {}\n', config))).not.toContain('event-naming');
    const elsewhere = '/app/src/billing/billing/domain/issue-invoice.ts';
    expect(modelIds(analyze(elsewhere, bad, config))).not.toContain('event-naming');
  });
});
