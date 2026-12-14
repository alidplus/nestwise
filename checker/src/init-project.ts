import type { CheckerConfig, ContextDependency, ContextRelationship, SubdomainType } from './types.js';
import { defaultSpecPrefix } from './spec/prefix.js';

/** Turns the model rules on for that context. */
export const DDD_PRESET = 'ddd';

/** Turns the living-spec rules on for that context. Independent of `ddd`. */
export const SPECS_PRESET = 'specs';

const KNOWN_PRESETS = new Set<string>([DDD_PRESET, SPECS_PRESET]);

const RELATIONSHIPS = new Set<ContextRelationship>([
  'customer-supplier',
  'conformist',
  'anticorruption-layer',
  'shared-kernel',
  'separate-ways',
  'open-host',
]);

const SEGMENT = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export interface InitSubdomain {
  name: string;
  type: SubdomainType;
}

export interface InitContext {
  name: string;
  subdomain: string;
  dependsOn?: ContextDependency[];
  /**
   * Presets an ADR already chose, besides the core default.
   * A supporting or generic context lists `ddd` here only when that ADR exists.
   */
  presets?: string[];
}

export interface InitProjectInput {
  subdomains: InitSubdomain[];
  contexts: InitContext[];
}

export interface InitFile {
  path: string;
  contents: string;
}

export interface PresetIssue {
  context: string;
  message: string;
}

function segment(name: string, label: string): string {
  if (!SEGMENT.test(name)) {
    throw new Error(`${label} "${name}" must be kebab-case.`);
  }
  return name;
}

function className(segmentName: string): string {
  return segmentName
    .split('-')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('');
}

/**
 * Core contexts get `ddd` and `specs`.
 * A supporting or generic context gets a preset only when `extra` already lists it.
 * `specs` does not imply `ddd`.
 */
export function presetsFor(type: SubdomainType, extra: string[] | undefined): string[] | undefined {
  const listed = extra ?? [];
  const presets: string[] = [];
  if (type === 'core' || listed.includes(DDD_PRESET)) presets.push(DDD_PRESET);
  if (type === 'core' || listed.includes(SPECS_PRESET)) presets.push(SPECS_PRESET);
  return presets.length > 0 ? presets : undefined;
}

export function contextUsesPreset(config: CheckerConfig, contextName: string, preset: string): boolean {
  return config.contexts?.[contextName]?.presets?.includes(preset) ?? false;
}

/**
 * Config schema v2 for a project init has just classified.
 * Context paths are `src/<subdomain>/<context>`. Core contexts turn on `ddd` and `specs`.
 */
export function buildInitConfig(input: InitProjectInput): CheckerConfig {
  const subdomains: NonNullable<CheckerConfig['subdomains']> = {};
  for (const subdomain of input.subdomains) {
    const name = segment(subdomain.name, 'subdomain');
    if (subdomain.type !== 'core' && subdomain.type !== 'supporting' && subdomain.type !== 'generic') {
      throw new Error(`Subdomain "${name}" has no type.`);
    }
    subdomains[name] = { type: subdomain.type, path: `src/${name}` };
  }

  const contexts: NonNullable<CheckerConfig['contexts']> = {};
  const takenPrefixes = new Set<string>();
  for (const context of input.contexts) {
    const name = segment(context.name, 'context');
    const subdomainName = segment(context.subdomain, 'context subdomain');
    const subdomain = subdomains[subdomainName];
    if (!subdomain) throw new Error(`Context "${name}" names unknown subdomain "${subdomainName}".`);
    for (const dep of context.dependsOn ?? []) {
      if (!RELATIONSHIPS.has(dep.relationship)) {
        throw new Error(`Context "${name}" has unknown relationship "${dep.relationship}".`);
      }
    }
    const presets = presetsFor(subdomain.type, context.presets);
    const specPrefix = presets?.includes(SPECS_PRESET) ? defaultSpecPrefix(name, takenPrefixes) : undefined;
    if (specPrefix) takenPrefixes.add(specPrefix);
    contexts[name] = {
      subdomain: subdomainName,
      path: `${subdomain.path}/${name}`,
      ...(presets ? { presets } : {}),
      ...(specPrefix ? { specPrefix } : {}),
      ...(context.dependsOn && context.dependsOn.length > 0 ? { dependsOn: context.dependsOn } : {}),
    };
  }

  const usesSpecs = Object.values(contexts).some((ctx) => ctx.presets?.includes(SPECS_PRESET));
  return {
    layout: {
      platform: 'src/platform',
      maxFilesPerFolder: 12,
      publicApiFile: 'public-api.ts',
    },
    shared: ['src/platform'],
    subdomains,
    contexts,
    glossary: 'DOMAIN.md',
    ...(usesSpecs
      ? {
          specs: {
            path: 'specs',
            watch: ['domain', 'application', 'presentation'],
            staleAfterCommits: 5,
          },
        }
      : {}),
    globalAuthGuard: false,
    disabledRules: [],
    ignores: [],
  };
}

/**
 * Known preset ids, and `ddd` present on every core context.
 * `specs` is a known preset and stays optional, including on a core context.
 */
export function validatePresets(config: CheckerConfig): PresetIssue[] {
  const issues: PresetIssue[] = [];
  for (const [name, ctx] of Object.entries(config.contexts ?? {})) {
    for (const preset of ctx.presets ?? []) {
      if (!KNOWN_PRESETS.has(preset)) {
        issues.push({
          context: name,
          message: `Unknown preset "${preset}". Known presets are "${DDD_PRESET}" and "${SPECS_PRESET}".`,
        });
      }
    }
    const subdomain = ctx.subdomain ? config.subdomains?.[ctx.subdomain] : undefined;
    if (subdomain?.type === 'core' && !ctx.presets?.includes(DDD_PRESET)) {
      issues.push({
        context: name,
        message: `Context "${name}" is in core subdomain "${ctx.subdomain}" and must list preset "${DDD_PRESET}".`,
      });
    }
  }
  return issues;
}

/** The folders init creates. A layer folder appears later, when it has a file. */
export function initSkeletonFiles(config: CheckerConfig): InitFile[] {
  const contexts = Object.entries(config.contexts ?? {});
  const modules = contexts.map(([name]) => {
    const cls = `${className(name)}Module`;
    const folder = config.contexts?.[name]?.path ?? `src/${name}`;
    return { name, cls, folder };
  });

  const appImports = modules
    .map((mod) => `import { ${mod.cls} } from './${mod.folder.replace(/^src\//, '')}/${mod.name}.module';`)
    .join('\n');
  const appList = modules.map((mod) => mod.cls).join(', ');

  const files: InitFile[] = [
    {
      path: 'src/main.ts',
      contents: `import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

export async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  await app.listen(3000);
}
`,
    },
    {
      path: 'src/app.module.ts',
      contents: `import { Module } from '@nestjs/common';
${appImports}

@Module({ imports: [${appList}] })
export class AppModule {}
`,
    },
    {
      path: 'src/platform/config/config.ts',
      contents: `export const platformReady = true;
`,
    },
  ];

  for (const mod of modules) {
    files.push({
      path: `${mod.folder}/${mod.name}.module.ts`,
      contents: `import { Module } from '@nestjs/common';

@Module({})
export class ${mod.cls} {}
`,
    });
    files.push({
      path: `${mod.folder}/public-api.ts`,
      contents: `export {};
`,
    });
  }

  const contractUpstreams = new Set<string>();
  for (const [, ctx] of contexts) {
    if (!ctx.presets?.includes(DDD_PRESET)) continue;
    for (const dep of ctx.dependsOn ?? []) {
      if (dep.relationship === 'customer-supplier') contractUpstreams.add(dep.context);
    }
  }
  for (const name of contractUpstreams) {
    const folder = config.contexts?.[name]?.path;
    if (!folder) continue;
    files.push({
      path: `${folder}/${name}.contract.spec.ts`,
      contents: `/** Contract for the customer-supplier relationship. The upstream context owns it. */\nexport {};\n`,
    });
  }

  return files;
}
