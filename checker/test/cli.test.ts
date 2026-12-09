import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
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

    expect(hookStatus(cwd, PROVIDERS).find((row) => row.id === 'cursor')).toMatchObject({
      skill: true,
      hook: true,
    });
    expect(disableHooks(cwd, PROVIDERS)).toContain(hook);
    const cleared = JSON.parse(await readFile(hook, 'utf8')) as { hooks: { postToolUse: unknown[] } };
    expect(cleared.hooks.postToolUse).toEqual([]);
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
