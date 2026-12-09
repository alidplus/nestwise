#!/usr/bin/env node
import { readFileSync, realpathSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { Command } from 'commander';
import { check, exitCodeFor, listRules } from './index.js';
import { loadBrand, packageRoot } from './brand.js';
import { contextReport } from './context-command.js';
import { runHook } from './hook-run.js';
import { disableHooks, hookStatus } from './hooks-manifest.js';
import { install } from './install.js';
import { PROVIDERS, detectProviders } from './providers.js';
import { copyTemplates } from './templates.js';

const brand = loadBrand();

export function buildProgram(): Command {
  const program = new Command();
  program
    .name(brand.command)
    .description(brand.description)
    .version(readPackageVersion());

  program
    .command('check')
    .description('Statically check a NestJS project. Exit 2 when findings exist.')
    .argument('[path]', 'project root', '.')
    .option('--json', 'print JSON')
    .option('--github', 'print GitHub Actions annotations')
    .option('--config <file>', 'config file')
    .option('--list-rules', 'print the rule catalogue')
    .action(async (target: string, opts: { json?: boolean; github?: boolean; config?: string; listRules?: boolean }) => {
      if (opts.listRules) {
        for (const rule of listRules()) {
          console.log(`${rule.severity}\t${rule.id}\t${rule.description}`);
        }
        return;
      }
      const format = opts.json ? 'json' : opts.github ? 'github' : 'text';
      const { findings } = await check({
        root: path.resolve(target),
        format,
        configPath: opts.config,
      });
      process.exitCode = exitCodeFor(findings);
    });

  program
    .command('install')
    .description('Install the skill for the coding tools in this project')
    .option('--providers <list>', 'comma-separated: cursor,claude,codex,copilot,gemini,opencode,grok')
    .option('--scope <scope>', 'project or global', 'project')
    .option('--no-hooks', 'skip hook manifests')
    .action((opts: { providers?: string; scope: string; hooks: boolean }) => {
      const scope = opts.scope === 'global' ? 'global' : 'project';
      const result = install({
        cwd: process.cwd(),
        scope,
        providers: opts.providers?.split(',').map((id) => id.trim()).filter(Boolean),
        hooks: opts.hooks,
      });
      for (const file of result.installed) console.log(`installed ${path.relative(process.cwd(), file) || file}`);
      for (const file of result.hooks) console.log(`hook ${path.relative(process.cwd(), file)}`);
      for (const note of result.notes) console.log(note);
      console.log(`Reload your tool, then run /${brand.command} init`);
    });

  program
    .command('update')
    .description('Re-copy the skill into tools that already have it')
    .action(() => {
      const present = detectProviders(process.cwd()).map((provider) => provider.id);
      const result = install({
        cwd: process.cwd(),
        scope: 'project',
        providers: present.length > 0 ? present : ['cursor', 'claude'],
        hooks: false,
      });
      for (const file of result.installed) console.log(`updated ${path.relative(process.cwd(), file) || file}`);
    });

  program
    .command('context')
    .description('Print the context files an agent should read')
    .action(() => {
      console.log(contextReport(process.cwd()));
    });

  program
    .command('init')
    .description('Copy blank context templates into the current project')
    .option('--templates', 'write BUSINESS.md, DOMAIN.md, ARCHITECTURE.md, and the ADR template')
    .action((opts: { templates?: boolean }) => {
      if (!opts.templates) {
        console.log(`/${brand.command} init interviews you inside the agent and writes the context files.`);
        console.log(`Pass --templates to drop the blank files first.`);
        return;
      }
      for (const file of copyTemplates(process.cwd())) console.log(file);
    });

  program
    .command('hook')
    .description('Hook entrypoint. Reads a tool payload on stdin and prints findings.')
    .action(async () => {
      const stdin = readFileSync(0, 'utf8');
      const text = await runHook(stdin, process.cwd());
      if (text) process.stdout.write(text);
    });

  const hooks = program.command('hooks').description('Turn the checker hook on or off');
  hooks.command('on').action(() => {
    const providers = detectProviders(process.cwd());
    const targets = providers.length > 0 ? providers : [PROVIDERS[0], PROVIDERS[1]];
    const result = install({
      cwd: process.cwd(),
      scope: 'project',
      providers: targets.map((provider) => provider.id),
      hooks: true,
    });
    for (const file of result.hooks) console.log(`hook ${path.relative(process.cwd(), file)}`);
  });
  hooks.command('off').action(() => {
    const removed = disableHooks(process.cwd(), PROVIDERS);
    if (removed.length === 0) console.log('No Nestwise hooks to remove.');
    for (const file of removed) console.log(`removed hook entries from ${path.relative(process.cwd(), file)}`);
  });
  hooks.command('status').action(() => {
    for (const row of hookStatus(process.cwd(), PROVIDERS)) {
      console.log(`${row.id}\tskill=${row.skill ? 'yes' : 'no'}\thook=${row.hook ? 'yes' : 'no'}`);
    }
  });

  return program;
}

if (isMainModule()) {
  buildProgram().parseAsync(process.argv).catch((error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    console.error(message);
    process.exitCode = 1;
  });
}

function readPackageVersion(): string {
  try {
    const pkg = JSON.parse(readFileSync(path.join(packageRoot(), 'package.json'), 'utf8')) as { version?: string };
    return pkg.version ?? '0.0.0';
  } catch {
    return '0.0.0';
  }
}

/** True when node executes this file, including via an npm/npx bin symlink. */
function isMainModule(): boolean {
  const entry = process.argv[1];
  if (!entry) return false;
  try {
    return import.meta.url === pathToFileURL(realpathSync(entry)).href;
  } catch {
    return import.meta.url === pathToFileURL(path.resolve(entry)).href;
  }
}
