import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { check } from '../src/index.js';
import { normalizeConfig } from '../src/config.js';
import {
  buildInitConfig,
  contextUsesPreset,
  DDD_PRESET,
  initSkeletonFiles,
  SPECS_PRESET,
  validatePresets,
} from '../src/init-project.js';
import { validateSpecs } from '../src/spec/validate.js';
import type { CheckerConfig } from '../src/types.js';

const atelierLike = {
  subdomains: [
    { name: 'billing', type: 'core' as const },
    { name: 'tenancy', type: 'supporting' as const },
    { name: 'identity', type: 'generic' as const },
  ],
  contexts: [
    {
      name: 'billing',
      subdomain: 'billing',
      dependsOn: [{ context: 'tenancy', relationship: 'customer-supplier' as const }],
    },
    {
      name: 'tenancy',
      subdomain: 'tenancy',
      dependsOn: [{ context: 'billing', relationship: 'separate-ways' as const }],
    },
    { name: 'identity', subdomain: 'identity' },
  ],
};

describe('init config', () => {
  const roots: string[] = [];

  afterEach(async () => {
    await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
  });

  it('nests contexts, turns ddd on for core only, and keeps separate-ways from importing', () => {
    const config = buildInitConfig(atelierLike);
    expect(config.subdomains?.billing).toEqual({ type: 'core', path: 'src/billing' });
    expect(config.contexts?.billing?.path).toBe('src/billing/billing');
    expect(config.contexts?.tenancy?.path).toBe('src/tenancy/tenancy');
    expect(config.contexts?.identity?.path).toBe('src/identity/identity');
    expect(config.contexts?.billing?.presets).toEqual([DDD_PRESET, SPECS_PRESET]);
    expect(config.contexts?.billing?.specPrefix).toBe('BIL');
    expect(config.contexts?.tenancy?.presets).toBeUndefined();
    expect(config.contexts?.tenancy?.specPrefix).toBeUndefined();
    expect(config.contexts?.identity?.presets).toBeUndefined();
    expect(config.specs).toEqual({
      path: 'specs',
      watch: ['domain', 'application', 'presentation'],
      staleAfterCommits: 5,
    });
    expect(contextUsesPreset(config, 'billing', DDD_PRESET)).toBe(true);
    expect(contextUsesPreset(config, 'billing', SPECS_PRESET)).toBe(true);
    expect(contextUsesPreset(config, 'identity', DDD_PRESET)).toBe(false);
    expect(contextUsesPreset(config, 'identity', SPECS_PRESET)).toBe(false);
    expect(validatePresets(config)).toEqual([]);
    expect(validateSpecs(config)).toEqual([]);

    const loaded = normalizeConfig(config);
    expect(loaded.contexts?.billing?.mayImport).toEqual(['tenancy']);
    expect(loaded.contexts?.tenancy?.mayImport).toBeUndefined();
  });

  it('allows ddd on a non-core context only when the caller already lists it', () => {
    const config = buildInitConfig({
      subdomains: [{ name: 'identity', type: 'generic' }],
      contexts: [{ name: 'identity', subdomain: 'identity', presets: ['ddd'] }],
    });
    expect(config.contexts?.identity?.presets).toEqual(['ddd']);
    expect(config.contexts?.identity?.specPrefix).toBeUndefined();
    expect(config.specs).toBeUndefined();
    expect(validatePresets(config)).toEqual([]);
  });

  it('turns specs on without ddd when a non-core context already lists it', () => {
    const config = buildInitConfig({
      subdomains: [{ name: 'identity', type: 'generic' }],
      contexts: [{ name: 'identity', subdomain: 'identity', presets: ['specs'] }],
    });
    expect(config.contexts?.identity?.presets).toEqual(['specs']);
    expect(config.contexts?.identity?.specPrefix).toBe('IDE');
    expect(config.specs?.path).toBe('specs');
    expect(validatePresets(config)).toEqual([]);
    expect(validateSpecs(config)).toEqual([]);
  });

  it('lengthens a prefix when two core contexts would otherwise share one', () => {
    const config = buildInitConfig({
      subdomains: [{ name: 'money', type: 'core' }],
      contexts: [
        { name: 'billing', subdomain: 'money' },
        { name: 'billings', subdomain: 'money' },
      ],
    });
    expect(config.contexts?.billing?.specPrefix).toBe('BIL');
    expect(config.contexts?.billings?.specPrefix).toBe('BILL');
    expect(validateSpecs(config)).toEqual([]);
  });

  it('lets a core context drop specs and still requires ddd', () => {
    const config = buildInitConfig(atelierLike);
    const dropped: CheckerConfig = {
      ...config,
      contexts: {
        ...config.contexts,
        billing: { ...config.contexts!.billing!, presets: ['ddd'] },
      },
    };
    expect(validatePresets(dropped)).toEqual([]);
    expect(validateSpecs(dropped)).toEqual([]);
  });

  it('rejects an unknown preset and a core context that dropped ddd', () => {
    const config = buildInitConfig(atelierLike);
    const broken: CheckerConfig = {
      ...config,
      contexts: {
        ...config.contexts,
        billing: { ...config.contexts!.billing!, presets: ['cqrs'] },
        identity: { ...config.contexts!.identity!, presets: ['events'] },
      },
    };
    const issues = validatePresets(broken);
    expect(issues.map((issue) => issue.context).sort()).toEqual(['billing', 'billing', 'identity']);
    expect(issues.some((issue) => issue.message.includes('cqrs'))).toBe(true);
    expect(issues.some((issue) => issue.message.includes('must list preset'))).toBe(true);
    expect(issues.some((issue) => issue.message.includes('events'))).toBe(true);
  });

  it('writes a nested skeleton that passes the layout rules', async () => {
    const root = await mkdtemp(path.join(tmpdir(), 'nestwise-init-'));
    roots.push(root);
    const config = buildInitConfig(atelierLike);
    await writeFile(path.join(root, 'nestwise.config.json'), JSON.stringify(config, null, 2));
    for (const file of initSkeletonFiles(config)) {
      const absolute = path.join(root, file.path);
      await mkdir(path.dirname(absolute), { recursive: true });
      await writeFile(absolute, file.contents);
    }

    const result = await check({ root, quiet: true });
    expect(initSkeletonFiles(config).map((file) => file.path)).toContain(
      'src/tenancy/tenancy/tenancy.contract.spec.ts',
    );
    expect(result.notes).toEqual([]);
    expect(result.findings).toEqual([]);
  });
});
