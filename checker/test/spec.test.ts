import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import { check, listRules } from '../src/index.js';
import { contextReport } from '../src/context-command.js';
import { loadContextInputs } from '../src/spec/load.js';
import { parseSpec } from '../src/spec/parse.js';
import { defaultSpecPrefix } from '../src/spec/prefix.js';
import { validateSpecs } from '../src/spec/validate.js';
import type { CheckerConfig, Finding } from '../src/types.js';

const roots: string[] = [];

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

function billingConfig(overrides: Partial<CheckerConfig> = {}): CheckerConfig {
  const base: CheckerConfig = {
    subdomains: { billing: { type: 'core', path: 'src/billing' } },
    contexts: {
      billing: {
        subdomain: 'billing',
        path: 'src/billing/billing',
        presets: ['specs'],
        specPrefix: 'INV',
      },
    },
    specs: {
      path: 'specs',
      watch: ['domain', 'application', 'presentation'],
      staleAfterCommits: 5,
    },
  };
  return {
    ...base,
    ...overrides,
    contexts: overrides.contexts ?? base.contexts,
    subdomains: overrides.subdomains === undefined ? base.subdomains : overrides.subdomains,
  };
}

async function project(config: CheckerConfig, files: Record<string, string>) {
  const root = await mkdtemp(path.join(tmpdir(), 'nestwise-spec-'));
  roots.push(root);
  await writeFile(path.join(root, 'nestwise.config.json'), JSON.stringify(config, null, 2));
  for (const [rel, contents] of Object.entries(files)) {
    const absolute = path.join(root, rel);
    await mkdir(path.dirname(absolute), { recursive: true });
    await writeFile(absolute, contents);
  }
  const result = await check({ root, quiet: true });
  return { root, result };
}

function specIds(findings: Finding[]): string[] {
  return findings.filter((finding) => finding.rule.startsWith('spec-')).map((finding) => finding.rule);
}

const VALID = `---
context: billing
feature: issue-invoice
prefix: INV
status: accepted
version: 1
updated: 2026-01-15
changed-by: []
superseded-by:
retired: []
---
# Issue invoice

## Purpose
A firm bills an engagement.

## Terms
Invoice, Engagement

## Criteria

### INV-01 An invoice needs at least one line
Given an engagement with no billable lines
When the firm issues an invoice for it
Then the invoice is rejected as empty
Maps to: Invoice.issue() · invariant IV-1
Verified by: test

## Open Questions
- None.

## Changes
- v1 2026-01-15 created
`;

describe('spec format', () => {
  it('parses the reference template into front matter, sections, and criteria', async () => {
    const templatePath = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../templates/spec.md');
    const text = await readFile(templatePath, 'utf8');
    const spec = parseSpec('/tmp/issue-invoice.md', text);
    expect(spec.frontMatterProblems).toEqual([]);
    expect(spec.frontMatter).toMatchObject({
      context: 'billing',
      feature: 'issue-invoice',
      prefix: 'INV',
      status: 'draft',
      version: 1,
      updated: '2026-01-15',
      changedBy: [],
      retired: [],
    });
    expect(spec.frontMatter?.supersededBy).toBeUndefined();
    expect(spec.sections.map((section) => section.heading)).toEqual([
      'Purpose',
      'Terms',
      'Criteria',
      'Open Questions',
      'Changes',
    ]);
    expect(spec.criteria.map((criterion) => criterion.id)).toEqual(['INV-01', 'INV-02']);
    expect(spec.criteria[0]).toMatchObject({
      title: 'An invoice needs at least one line',
      given: 'an engagement with no billable lines',
      when: 'the firm issues an invoice for it',
      then: 'the invoice is rejected as empty',
      mapsTo: 'Invoice.issue() · invariant IV-1',
      verifiedBy: 'test',
    });
  });

  it('derives a short unique prefix from the context name', () => {
    expect(defaultSpecPrefix('billing')).toBe('BIL');
    expect(defaultSpecPrefix('client-work')).toBe('CW');
    expect(defaultSpecPrefix('payment', new Set(['PAY']))).toBe('PAYM');
  });
});

describe('spec rules', () => {
  it('registers spec-status and spec-criterion-id at P2', () => {
    const byId = new Map(listRules().map((rule) => [rule.id, rule.severity]));
    expect(byId.get('spec-status')).toBe('P2');
    expect(byId.get('spec-criterion-id')).toBe('P2');
    expect(byId.has('spec-mapping-broken')).toBe(false);
  });

  it('accepts a spec that follows the template', async () => {
    const { result } = await project(billingConfig(), {
      'src/billing/billing/specs/issue-invoice.md': VALID,
    });
    expect(specIds(result.findings)).toEqual([]);
    expect(result.notes).toEqual([]);
  });

  it('reports planted structural violations', async () => {
    const broken = `---
context: payments
feature: Issue Invoice
prefix: PAY
status: wip
version: 0
updated: yesterday
changed-by:
  - docs/decisions/0007-missing.md
superseded-by: specs/does-not-exist.md
retired:
  - INV-03
---
# Issue invoice

## Criteria

### An invoice needs a line
Given nothing
When it is issued
Then it fails

### INV-1 Too short
Then no

### PAY-01 Wrong prefix
Then no

### INV-02 Shared
Then no

### INV-02 Shared again
Then no

### INV-03 Retired
Then no

### INV-04
Then no
`;
    const { result } = await project(billingConfig(), {
      'src/billing/billing/specs/issue-invoice.md': broken,
      'src/billing/billing/specs/other.md': VALID.replace('feature: issue-invoice', 'feature: other').replace(
        '### INV-01 An invoice needs at least one line',
        '### INV-02 An invoice needs at least one line',
      ),
    });
    const messages = result.findings.filter((finding) => finding.rule.startsWith('spec-')).map((finding) => finding.message);
    expect(messages.some((message) => message.includes('context is "payments"'))).toBe(true);
    expect(messages.some((message) => message.includes('must be kebab-case'))).toBe(true);
    expect(messages.some((message) => message.includes('status is "wip"'))).toBe(true);
    expect(messages.some((message) => message.includes('version must be an integer'))).toBe(true);
    expect(messages.some((message) => message.includes('updated must be YYYY-MM-DD'))).toBe(true);
    expect(messages.some((message) => message.includes('0007-missing.md'))).toBe(true);
    expect(messages.some((message) => message.includes('prefix is PAY'))).toBe(true);
    expect(messages.some((message) => message.includes('has no id'))).toBe(true);
    expect(messages.some((message) => message.includes('INV-1 needs at least two digits'))).toBe(true);
    expect(messages.some((message) => message.includes('PAY-01 does not use'))).toBe(true);
    expect(messages.some((message) => message.includes('INV-02 is already used'))).toBe(true);
    expect(messages.some((message) => message.includes('INV-03 is retired'))).toBe(true);
    expect(messages.some((message) => message.includes('INV-04 needs a title'))).toBe(true);
  });

  it('requires a successor for a superseded spec and accepts one that resolves', async () => {
    const superseded = VALID.replace('status: accepted', 'status: superseded').replace(
      'feature: issue-invoice',
      'feature: old-invoice',
    );
    const missing = await project(billingConfig(), {
      'src/billing/billing/specs/old-invoice.md': superseded,
    });
    expect(specIds(missing.result.findings)).toContain('spec-status');
    expect(missing.result.findings.some((finding) => finding.message.includes('superseded-by'))).toBe(true);

    const linked = superseded.replace('superseded-by:', 'superseded-by: src/billing/billing/specs/issue-invoice.md');
    const present = await project(billingConfig(), {
      'src/billing/billing/specs/old-invoice.md': linked,
      'src/billing/billing/specs/issue-invoice.md': VALID,
    });
    expect(present.result.findings.filter((finding) => finding.message.includes('superseded'))).toEqual([]);
  });

  it('stays silent without the specs preset and without subdomains', async () => {
    const files = { 'src/billing/billing/specs/issue-invoice.md': 'not a spec\n' };
    const withoutPreset = await project(
      billingConfig({
        contexts: {
          billing: { subdomain: 'billing', path: 'src/billing/billing', presets: ['ddd'], specPrefix: 'INV' },
        },
      }),
      files,
    );
    expect(specIds(withoutPreset.result.findings)).toEqual([]);

    const { subdomains: _dropped, ...withoutKey } = billingConfig();
    const withoutSubdomains = await project(withoutKey, files);
    expect(specIds(withoutSubdomains.result.findings)).toEqual([]);
    expect(withoutSubdomains.result.notes).toEqual([
      'Layout rules skipped: this config has no subdomains key, so it is the pre-layout format. Add subdomains to turn them on. This note is not a finding.',
    ]);
  });

  it('runs specs without ddd, and does not run ddd rules because of specs', async () => {
    const { result } = await project(billingConfig(), {
      'src/billing/billing/specs/notes.md': '# no front matter\n',
      'src/billing/billing/domain/invoice.ts': 'export class Invoice { total: number }\n',
    });
    expect(specIds(result.findings)).toContain('spec-status');
    expect(result.findings.some((finding) => finding.rule === 'primitive-money')).toBe(false);
  });

  it('reads a docs mirror and ignores a specs folder when path says so', async () => {
    const config = billingConfig({
      specs: { path: 'docs/specs/{subdomain}/{context}', watch: ['domain'], staleAfterCommits: 5 },
    });
    const hidden = await project(config, {
      'src/billing/billing/specs/issue-invoice.md': 'not a spec\n',
    });
    expect(specIds(hidden.result.findings)).toEqual([]);

    const visible = await project(config, {
      'docs/specs/billing/billing/issue-invoice.md': 'not a spec\n',
    });
    expect(specIds(visible.result.findings)).toContain('spec-status');
    expect(visible.result.findings.some((finding) => finding.file === 'docs/specs/billing/billing/issue-invoice.md')).toBe(
      true,
    );
  });

  it('honours an ignore and an HTML disable comment', async () => {
    const ignored = await project(
      billingConfig({
        ignores: [{ rule: 'spec-status', file: 'src/billing/billing/specs/issue-invoice.md' }],
      }),
      { 'src/billing/billing/specs/issue-invoice.md': '# no front matter\n' },
    );
    expect(specIds(ignored.result.findings)).toEqual([]);

    const disabled = `---
context: billing
feature: issue-invoice
prefix: INV
status: accepted
version: 1
updated: 2026-01-15
changed-by: []
retired: []
---
## Criteria

<!-- nestwise-disable-next-line spec-criterion-id -->
### An invoice needs a line
Then it fails
`;
    const { result } = await project(billingConfig(), {
      'src/billing/billing/specs/issue-invoice.md': disabled,
    });
    expect(specIds(result.findings)).toEqual([]);
  });

  it('skips a disabled rule and still runs the other', async () => {
    const { result } = await project(billingConfig({ disabledRules: ['spec-status'] }), {
      'src/billing/billing/specs/issue-invoice.md': '## Criteria\n\n### No id\nThen no\n',
    });
    expect(specIds(result.findings)).toEqual(['spec-criterion-id']);
  });

  it('collects spec markdown and every test suffix for the context', async () => {
    const config = billingConfig();
    const { root } = await project(config, {
      'src/billing/billing/specs/issue-invoice.md': VALID,
      'src/billing/billing/domain/invoice.ts': 'export class Invoice {}\n',
      'src/billing/billing/domain/invoice.spec.ts': 'describe("INV-01", () => {});\n',
      'src/billing/billing/infrastructure/persistence/invoice.int-spec.ts': 'export {}\n',
      'src/billing/billing/billing.contract.spec.ts': 'export {}\n',
      'test/e2e/billing/pay.e2e-spec.ts': 'export {}\n',
    });
    const [input] = loadContextInputs(root, config);
    expect(input?.specs.map((spec) => path.basename(spec.file))).toEqual(['issue-invoice.md']);
    const tests = (input?.testFiles ?? []).map((file) => path.basename(file.file)).sort();
    expect(tests).toEqual([
      'billing.contract.spec.ts',
      'invoice.int-spec.ts',
      'invoice.spec.ts',
      'pay.e2e-spec.ts',
    ]);
  });

  it('lists specs by status from the context command', async () => {
    const { root } = await project(billingConfig(), {
      'src/billing/billing/specs/issue-invoice.md': VALID,
    });
    const report = contextReport(root);
    expect(report).toContain('specs src/billing/billing/specs/issue-invoice.md: accepted v1 updated 2026-01-15');
  });

  it('rejects a bad specs block and a shared prefix', () => {
    const issues = validateSpecs({
      specs: { path: ' ', watch: ['http'], staleAfterCommits: 0 },
      contexts: {
        billing: { path: 'src/billing/billing', presets: ['specs'], specPrefix: 'INV' },
        payments: { path: 'src/payments/payments', presets: ['specs'], specPrefix: 'inv' },
        letters: { path: 'src/letters/letters', presets: ['specs'], specPrefix: 'I' },
      },
    });
    const messages = issues.map((issue) => issue.message);
    expect(messages.some((message) => message.includes('specs.path'))).toBe(true);
    expect(messages.some((message) => message.includes('specs.watch'))).toBe(true);
    expect(messages.some((message) => message.includes('staleAfterCommits'))).toBe(true);
    expect(messages.some((message) => message.includes('already used'))).toBe(true);
    expect(messages.some((message) => message.includes('2 to 5 letters'))).toBe(true);
  });
});
