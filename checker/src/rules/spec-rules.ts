import { existsSync } from 'node:fs';
import path from 'node:path';
import type { Finding, Rule } from '../types.js';
import { layoutEnabled } from './layout-shared.js';
import { SPECS_PRESET } from '../init-project.js';
import type { ContextCheckInput } from '../spec/load.js';
import type { SpecDocument } from '../spec/parse.js';
import { explicitPrefixIssue, normalizeSpecPrefix, defaultSpecPrefix } from '../spec/prefix.js';
import { isFirstSpecsContext, specsBlockProblems } from '../spec/validate.js';

export interface ContextRule extends Rule {
  kind: 'context';
  checkContext: (input: ContextCheckInput) => Finding[];
}

export function isContextRule(rule: Rule): rule is ContextRule {
  return (rule as ContextRule).kind === 'context';
}

function hit(rule: string, file: string, message: string, fix: string, line?: number): Finding {
  return { rule, severity: 'P2', file, line, message, fix };
}

function rel(root: string, file: string): string {
  return path.relative(root, file).split(path.sep).join('/');
}

function fieldLine(text: string, key: string): number {
  const lines = text.split('\n');
  for (let index = 0; index < lines.length; index++) {
    if (new RegExp(`^${key}\\s*:`).test(lines[index] ?? '')) return index + 1;
  }
  return 1;
}

function problemLine(text: string, problem: string): number {
  const key = /front matter (?:is missing )?([a-z-]+)/.exec(problem)?.[1];
  if (!key || key === 'is' || key === 'must') return 1;
  return fieldLine(text, key);
}

function resolves(root: string, specFile: string, target: string): boolean {
  return existsSync(path.resolve(root, target)) || existsSync(path.resolve(path.dirname(specFile), target));
}

function activePrefix(input: ContextCheckInput): string | undefined {
  if (explicitPrefixIssue(input.context.specPrefix)) return undefined;
  return input.specPrefix ?? input.defaultPrefix;
}

function applies(input: ContextCheckInput): boolean {
  return layoutEnabled(input.config) && (input.context.presets?.includes(SPECS_PRESET) ?? false);
}

export const specStatusRule: ContextRule = {
  id: 'spec-status',
  name: 'Spec Status',
  description:
    'Front matter missing or invalid, a status other than draft, accepted, or superseded, a superseded spec with no successor on disk, or a changed-by path that is not on disk.',
  severity: 'P2',
  kind: 'context',
  check() {
    return [];
  },
  checkContext(input) {
    if (!applies(input)) return [];
    const findings: Finding[] = [];
    if (isFirstSpecsContext(input.config, input.contextName)) {
      const anchor = input.specs[0]?.file ?? path.join(input.root, 'nestwise.config.json');
      for (const problem of specsBlockProblems(input.config)) {
        findings.push(
          hit(
            'spec-status',
            anchor,
            problem,
            'Fix the specs block. path is a folder or a docs/specs/{subdomain}/{context} pattern. watch lists layers. staleAfterCommits is an integer of 1 or more.',
            1,
          ),
        );
      }
    }

    for (const spec of input.specs) {
      for (const problem of spec.frontMatterProblems) {
        findings.push(
          hit(
            'spec-status',
            spec.file,
            problem,
            'Add front matter with context, feature, prefix, status (draft, accepted, or superseded), version, updated, changed-by, superseded-by, and retired.',
            problemLine(spec.text, problem),
          ),
        );
      }
      findings.push(...crossChecks(input, spec));
    }
    return findings;
  },
};

function crossChecks(input: ContextCheckInput, spec: SpecDocument): Finding[] {
  const matter = spec.frontMatter;
  if (!matter) return [];
  const findings: Finding[] = [];
  const prefixProblem = spec.frontMatterProblems.some((problem) => problem.includes('prefix'));
  const featureProblem = spec.frontMatterProblems.some((problem) => problem.includes('feature'));

  if (matter.context && matter.context !== input.contextName) {
    findings.push(
      hit(
        'spec-status',
        spec.file,
        `Front matter context is "${matter.context}" but this file belongs to "${input.contextName}".`,
        `Set context to ${input.contextName}, or move the file to that context's specs folder.`,
        fieldLine(spec.text, 'context'),
      ),
    );
  }

  if (matter.feature && !featureProblem) {
    const stem = path.basename(spec.file, '.md');
    if (stem !== matter.feature) {
      findings.push(
        hit(
          'spec-status',
          spec.file,
          `Front matter feature is "${matter.feature}" but the file is named ${stem}.md.`,
          'Name the file by the feature, in kebab-case. One file per feature.',
          fieldLine(spec.text, 'feature'),
        ),
      );
    }
  }

  const prefix = activePrefix(input);
  if (matter.prefix && prefix && !prefixProblem && matter.prefix !== prefix) {
    findings.push(
      hit(
        'spec-status',
        spec.file,
        `Front matter prefix is ${matter.prefix} but context ${input.contextName} uses ${prefix}.`,
        `Set prefix to ${prefix}. Criterion ids are ${prefix}-01, ${prefix}-02, and so on.`,
        fieldLine(spec.text, 'prefix'),
      ),
    );
  }

  if (matter.status === 'superseded') {
    if (!matter.supersededBy) {
      findings.push(
        hit(
          'spec-status',
          spec.file,
          'A superseded spec needs superseded-by pointing at the replacement.',
          'Set superseded-by to the path of the spec that replaces this one, and keep this file in place.',
          fieldLine(spec.text, 'status'),
        ),
      );
    } else if (!resolves(input.root, spec.file, matter.supersededBy)) {
      findings.push(
        hit(
          'spec-status',
          spec.file,
          `superseded-by "${matter.supersededBy}" is not a file on disk.`,
          'Point superseded-by at a spec file that exists, from the project root or from this file.',
          fieldLine(spec.text, 'superseded-by'),
        ),
      );
    }
  }

  for (const entry of matter.changedBy) {
    if (resolves(input.root, spec.file, entry)) continue;
    findings.push(
      hit(
        'spec-status',
        spec.file,
        `changed-by path "${entry}" is not on disk.`,
        'Point changed-by at an ADR under docs/decisions/, or remove the path until that ADR exists.',
        fieldLine(spec.text, 'changed-by'),
      ),
    );
  }

  return findings;
}

export const specCriterionIdRule: ContextRule = {
  id: 'spec-criterion-id',
  name: 'Spec Criterion Id',
  description:
    'A criterion with no id, an id that does not use the context prefix, a duplicate id in the context, or an id that is also retired.',
  severity: 'P2',
  kind: 'context',
  check() {
    return [];
  },
  checkContext(input) {
    if (!applies(input)) return [];
    const findings: Finding[] = [];
    const anchor = input.specs[0]?.file ?? path.join(input.root, 'nestwise.config.json');
    const prefixIssue = explicitPrefixIssue(input.context.specPrefix);
    if (prefixIssue) {
      findings.push(
        hit(
          'spec-criterion-id',
          anchor,
          prefixIssue,
          'Set specPrefix to 2 to 5 letters, unique in the project. The default is the first letters of the context name.',
          1,
        ),
      );
    }

    const prefix = activePrefix(input);
    if (prefix) {
      for (const [name, ctx] of Object.entries(input.config.contexts ?? {})) {
        if (name === input.contextName || !ctx.presets?.includes(SPECS_PRESET)) continue;
        if (explicitPrefixIssue(ctx.specPrefix)) continue;
        const other = normalizeSpecPrefix(ctx.specPrefix) ?? defaultSpecPrefix(name);
        if (other !== prefix) continue;
        findings.push(
          hit(
            'spec-criterion-id',
            anchor,
            `specPrefix ${prefix} is also used by context ${name}.`,
            'Give each spec-governed context its own prefix. Ids only grow, and a prefix is never shared.',
            1,
          ),
        );
        break;
      }
    }

    const retired = new Set<string>();
    for (const spec of input.specs) {
      for (const id of spec.frontMatter?.retired ?? []) retired.add(id);
    }
    const seen = new Map<string, { file: string; line: number }>();
    for (const spec of input.specs) {
      for (const criterion of spec.criteria) {
        if (criterion.shortId) {
          const letters = criterion.shortId.split('-')[0];
          findings.push(
            hit(
              'spec-criterion-id',
              spec.file,
              `${criterion.shortId} needs at least two digits, as in ${letters}-01.`,
              'Number criteria PREFIX-01, PREFIX-02, and so on. A changed meaning gets a new id. The old id moves to retired.',
              criterion.line,
            ),
          );
          continue;
        }
        if (!criterion.id) {
          findings.push(
            hit(
              'spec-criterion-id',
              spec.file,
              `Criterion has no id. Write ### ${prefix ?? 'PREFIX'}-01 and a title.`,
              'Every criterion heading is ### PREFIX-NN followed by a title. The prefix is this context\'s specPrefix.',
              criterion.line,
            ),
          );
          continue;
        }
        if (!criterion.title) {
          findings.push(
            hit(
              'spec-criterion-id',
              spec.file,
              `${criterion.id} needs a title on the same heading.`,
              `Write ### ${criterion.id} and the rule in a few words.`,
              criterion.line,
            ),
          );
        }
        if (prefix && !criterion.id.startsWith(`${prefix}-`)) {
          findings.push(
            hit(
              'spec-criterion-id',
              spec.file,
              `${criterion.id} does not use this context's prefix ${prefix}.`,
              `Use ${prefix}- and the next free number. Do not reuse a prefix from another context.`,
              criterion.line,
            ),
          );
        }
        if (retired.has(criterion.id)) {
          findings.push(
            hit(
              'spec-criterion-id',
              spec.file,
              `${criterion.id} is retired and cannot be reused.`,
              'Leave the id in retired. Give the new rule the next number.',
              criterion.line,
            ),
          );
        }
        const prior = seen.get(criterion.id);
        if (prior) {
          findings.push(
            hit(
              'spec-criterion-id',
              spec.file,
              `${criterion.id} is already used in ${rel(input.root, prior.file)}.`,
              'Ids are unique in the context. Use the next number.',
              criterion.line,
            ),
          );
        } else {
          seen.set(criterion.id, { file: spec.file, line: criterion.line });
        }
      }
    }
    return findings;
  },
};

export const specRules: ContextRule[] = [specStatusRule, specCriterionIdRule];
