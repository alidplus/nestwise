import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export interface Brand {
  name: string;
  package: string;
  command: string;
  slug: string;
  tagline: string;
  description: string;
}

export function packageRoot(): string {
  const here = path.dirname(fileURLToPath(import.meta.url));
  return path.resolve(here, '../..');
}

export function loadBrand(root = packageRoot()): Brand {
  return JSON.parse(readFileSync(path.join(root, 'brand.json'), 'utf8')) as Brand;
}
