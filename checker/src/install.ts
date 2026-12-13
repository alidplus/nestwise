import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { loadBrand, packageRoot } from './brand.js';
import { enableHooks } from './hooks-manifest.js';
import { commandMarkdown, detectProviders, providerById, ruleMarkdown, type Provider } from './providers.js';

export interface InstallRequest {
  cwd: string;
  scope: 'project' | 'global';
  providers?: string[];
  hooks: boolean;
  home?: string;
  skillSource?: string;
}

export interface InstallResult {
  installed: string[];
  hooks: string[];
  notes: string[];
}

export function install(request: InstallRequest): InstallResult {
  const brand = loadBrand();
  const home = request.home ?? process.env.HOME ?? process.env.USERPROFILE ?? '';
  const chosen = chooseProviders(request);
  const source = request.skillSource ?? path.join(packageRoot(), 'skill', brand.slug);
  if (!existsSync(path.join(source, 'SKILL.md'))) {
    throw new Error(`Skill source is missing SKILL.md at ${source}`);
  }

  const installed: string[] = [];
  const notes: string[] = [];

  if (request.providers === undefined && request.scope === 'project') {
    const detected = detectProviders(request.cwd);
    if (detected.length === 0) {
      notes.push('No tool directory was detected. Installed for Cursor and Claude Code. Re-run with --providers to add others.');
    }
  }

  for (const provider of chosen) {
    const base = request.scope === 'global' ? provider.globalSkillDir(home) : path.join(request.cwd, provider.projectSkillDir);
    const destination = path.join(base, brand.slug);
    mkdirSync(destination, { recursive: true });
    cpSync(source, destination, { recursive: true });
    installed.push(destination);

    if (provider.commandFile && request.scope === 'project') {
      const commandPath = path.join(request.cwd, provider.commandFile);
      mkdirSync(path.dirname(commandPath), { recursive: true });
      writeFileSync(commandPath, commandMarkdown(provider));
      installed.push(commandPath);
    }
    if (provider.ruleFile && request.scope === 'project') {
      const rulePath = path.join(request.cwd, provider.ruleFile);
      mkdirSync(path.dirname(rulePath), { recursive: true });
      writeFileSync(rulePath, ruleMarkdown(provider));
      installed.push(rulePath);
    }
  }

  let hooks: string[] = [];
  if (request.hooks && request.scope === 'project') {
    hooks = enableHooks(request.cwd, chosen);
  }
  if (request.hooks && request.scope === 'global') {
    notes.push('Hooks are project-local. Run nestwise hooks on inside a project to wire them.');
  }

  return { installed, hooks, notes };
}

function chooseProviders(request: InstallRequest): Provider[] {
  if (request.providers && request.providers.length > 0) {
    return request.providers.map((id) => providerById(id));
  }
  if (request.scope === 'global') {
    throw new Error('A global install needs --providers so it does not write every tool in your home directory.');
  }
  const detected = detectProviders(request.cwd);
  if (detected.length > 0) return detected;
  return [providerById('cursor'), providerById('claude')];
}

export function listSkillFiles(dir: string): string[] {
  const out: string[] = [];
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listSkillFiles(full));
    else out.push(full);
  }
  return out;
}
