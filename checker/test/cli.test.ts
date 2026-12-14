import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import { contextReport } from '../src/context-command.js';
import { runHook } from '../src/hook-run.js';
import { disableHooks, hookStatus } from '../src/hooks-manifest.js';
import { install } from '../src/install.js';
import { PROVIDERS } from '../src/providers.js';
import { copyTemplates } from '../src/templates.js';

describe('installer and hook', () => {
  const roots: string[] = [];

  afterEach(async () => {
    await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
  });

  it('copies the skill and writes a Cursor hook manifest', async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), 'nestwise-install-'));
    roots.push(cwd);
    const result = install({ cwd, scope: 'project', providers: ['cursor'], hooks: true });
    const skill = path.join(cwd, '.cursor', 'skills', 'nestwise', 'SKILL.md');
    const hook = path.join(cwd, '.cursor', 'hooks.json');
    expect(result.installed).toContain(path.join(cwd, '.cursor', 'skills', 'nestwise'));
    expect(await readFile(skill, 'utf8')).toContain('name: nestwise');
    const manifest = JSON.parse(await readFile(hook, 'utf8')) as {
      hooks: { postToolUse: Array<{ command: string }> };
    };
    expect(manifest.hooks.postToolUse[0]?.command).toContain('.cursor/skills/nestwise/scripts/hook.mjs');

    const command = await readFile(path.join(cwd, '.cursor', 'commands', 'nestwise.md'), 'utf8');
    const rule = await readFile(path.join(cwd, '.cursor', 'rules', 'nestwise.mdc'), 'utf8');
    for (const text of [command, rule]) {
      expect(text).toContain('how to');
      expect(text).toContain('how should I');
      expect(text).toContain('how do I');
      expect(text).toContain('reference/how.md');
      expect(text).toContain('Never answer from general knowledge');
    }

    expect(hookStatus(cwd, PROVIDERS).find((row) => row.id === 'cursor')).toMatchObject({
      skill: true,
      hook: true,
    });
    expect(disableHooks(cwd, PROVIDERS)).toContain(hook);
    const cleared = JSON.parse(await readFile(hook, 'utf8')) as { hooks: { postToolUse: unknown[] } };
    expect(cleared.hooks.postToolUse).toEqual([]);
  });

  it('dispatches a leading how, including how to, to the how playbook', async () => {
    const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..');
    const skill = await readFile(path.join(root, 'skill/nestwise/SKILL.md'), 'utf8');
    const routing = await readFile(path.join(root, 'skill/nestwise/reference/routing.md'), 'utf8');
    const how = await readFile(path.join(root, 'skill/nestwise/reference/how.md'), 'utf8');
    for (const text of [skill, routing]) {
      expect(text).toContain('how to');
      expect(text).toContain('how should I');
      expect(text).toContain('how do I');
      expect(text).toMatch(/you MUST/);
      expect(text).toContain('Never answer from general knowledge');
    }
    expect(how).toContain('ChairTime');
    expect(how).toContain('/nestwise plan Run ChairTime as one container next to PostgreSQL');
    expect(how).toContain('migrationsRun: true');
    expect(how).toContain('/nestwise scaffold Write the container files');
    expect(how).toContain('/nestwise harden The container setup');
    expect(how).toContain('Before you name a command, open its reference');
    expect(how).not.toContain('No Nestwise command writes the Dockerfile');
    expect(how).toContain('Never answer from general knowledge');
    expect(how).toContain('Never write a generic tutorial');
    expect(how).toContain('Never dump code');

    const scaffold = await readFile(path.join(root, 'skill/nestwise/reference/scaffold.md'), 'utf8');
    expect(scaffold).toContain('Dockerfile');
    expect(scaffold).toContain('.dockerignore');
    expect(scaffold).toContain('hardcoded-secret');
    expect(scaffold).toContain('non-root');
    expect(scaffold).toContain('.env*');
    expect(scaffold).toContain('Do not introduce Prisma, CQRS, or a microservice.');

    const harden = await readFile(path.join(root, 'skill/nestwise/reference/harden.md'), 'utf8');
    expect(harden).toContain('container setup');
    expect(harden).toContain('enableShutdownHooks');
    expect(harden).toContain('Migrations on boot');
  });

  it('keeps one domain-first layout and no flat MVP exception', async () => {
    const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..');
    const read = (rel: string) => readFile(path.join(root, rel), 'utf8');
    const layout = await read('skill/nestwise/reference/layout.md');
    const quality = await read('skill/nestwise/reference/quality-floor.md');
    const init = await read('skill/nestwise/reference/init.md');
    const skill = await read('skill/nestwise/SKILL.md');
    const routing = await read('skill/nestwise/reference/routing.md');
    expect(layout).toContain('src/<subdomain>/<context>/');
    expect(layout).toContain('public-api.ts');
    expect(layout).toContain('shared-kernel/');
    expect(layout).toContain('application/queries/');
    expect(layout).toContain('infrastructure/persistence/');
    expect(layout).toContain('even when that subdomain has only one context');
    expect(quality).not.toContain('Layout by stage');
    expect(quality).not.toContain('Do not create empty');
    expect(init).toContain('templates/BUSINESS.md');
    expect(init).toContain('templates/DOMAIN.md');
    expect(init).toContain('templates/ARCHITECTURE.md');
    expect(init).not.toContain('## Product Purpose');
    expect(init).toContain('layout.md');
    for (const text of [skill, routing]) {
      expect(text).toContain('layout.md');
      expect(text).toContain('Do not flatten a context at MVP');
    }
    for (const name of ['scaffold.md', 'shape.md', 'plan.md', 'evolve.md', 'extract.md']) {
      const body = await read(`skill/nestwise/reference/${name}`);
      expect(body).toContain('layout.md');
    }
  });

  it('wires the question loop into init, shape, plan, decide, critique, and how', async () => {
    const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..');
    const read = (rel: string) => readFile(path.join(root, rel), 'utf8');
    const questions = await read('skill/nestwise/reference/modeling-questions.md');
    const model = await read('skill/nestwise/reference/model.md');
    expect(questions).toContain('At most five questions');
    expect(questions).toContain('At most three rounds');
    expect(questions).toContain('Open Questions');
    expect(questions).toContain('pp.400–409');
    expect(questions).toContain('Shared kernel or conformist');
    expect(questions).toContain('Whose change breaks whom?');
    expect(model).toContain('Full DDD effort goes only to the core');
    expect(model).toContain('nestwise.config.json');
    expect(model).toContain('Open Questions');

    for (const name of ['init.md', 'shape.md', 'plan.md', 'decide.md', 'critique.md', 'how.md']) {
      const body = await read(`skill/nestwise/reference/${name}`);
      expect(body).toContain('modeling-questions.md');
      expect(body).toContain('model.md');
    }
    const init = await read('skill/nestwise/reference/init.md');
    expect(init).toContain('"presets": ["ddd", "specs"]');
    expect(init).toContain('src/<subdomain>/<context>');
    expect(init).toContain('npx nestwise check');
    expect(init).toContain('public-api.ts');
    const critique = await read('skill/nestwise/reference/critique.md');
    expect(critique).toContain('p.490');
    expect(critique).toContain('| Model |');
  });

  it('copies templates without overwriting', async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), 'nestwise-templates-'));
    roots.push(cwd);
    expect(copyTemplates(cwd)).toContain('BUSINESS.md');
    expect(copyTemplates(cwd)).toContain('BUSINESS.md (kept existing)');
    expect(contextReport(cwd)).toContain('BUSINESS.md:');
    expect(contextReport(cwd)).not.toContain('BUSINESS.md: missing');
  });

  it('reports findings for a file path on stdin', async () => {
    const cwd = await mkdtemp(path.join(tmpdir(), 'nestwise-hook-'));
    roots.push(cwd);
    await mkdir(path.join(cwd, 'src'), { recursive: true });
    const file = path.join(cwd, 'src', 'users.controller.ts');
    await writeFile(
      file,
      `@Controller('users')
      export class UsersController {
        @Get()
        list() { return []; }
      }
      `,
    );
    const text = await runHook(JSON.stringify({ tool_input: { path: file } }), cwd);
    expect(text).toContain('missing-auth-guard');
  });
});
