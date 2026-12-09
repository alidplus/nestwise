#!/usr/bin/env node
/**
 * Harness entrypoint. Delegates to the Nestwise CLI when this checkout has
 * been built, and to `npx nestwise hook` otherwise. Always exits 0: findings
 * are context for the agent, not a failed tool call.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const input = readFileSync(0, 'utf8');
const candidates = [
  path.resolve(here, '../../../checker/dist/cli.js'),
  path.resolve(here, '../../../../checker/dist/cli.js'),
];
const cli = candidates.find((candidate) => existsSync(candidate));
const result = cli
  ? spawnSync(process.execPath, [cli, 'hook'], { input, encoding: 'utf8' })
  : spawnSync('npx', ['--yes', 'nestwise', 'hook'], { input, encoding: 'utf8' });

if (result.stdout) process.stdout.write(result.stdout);
if (result.stderr) process.stderr.write(result.stderr);
process.exit(0);
