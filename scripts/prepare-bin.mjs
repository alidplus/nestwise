import { chmodSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const bin = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../checker/dist/cli.js');
if (!existsSync(bin)) {
  console.error(`Missing ${bin}. Run tsc before prepare-bin.`);
  process.exit(1);
}
chmodSync(bin, 0o755);
