import path from 'node:path';
import { SyntaxKind } from 'ts-morph';
import type { Finding, Rule } from '../types.js';
import { isFirstMatch, layerOf, norm, relFromSrc, trimPath } from './layout-shared.js';
import {
  aggregateRefs,
  contextAggregates,
  contractSpecStatus,
  dddContext,
  domainProperties,
  hit,
  ignoredWithAdr,
  isMoneyName,
  isPastTense,
  isPlainNumberOrString,
  isPlainString,
  lastToken,
  layerAllowed,
  projectRootFromFile,
  readGlossarySynonyms,
  repositorySubject,
  sameAggregateName,
  targetContext,
  textHasToken,
} from './model-shared.js';

function inDomain(filePath: string): boolean {
  return layerOf(filePath) === 'domain';
}

export const primitiveMoneyRule: Rule = {
  id: 'primitive-money',
  name: 'Primitive Money',
  description: 'A domain field or parameter named price, amount, total, fee, cost, or balance typed number or string.',
  severity: 'P2',
  check(sourceFile, _project, config): Finding[] {
    const filePath = sourceFile.getFilePath();
    if (!dddContext(config, filePath) || !inDomain(filePath)) return [];
    const findings: Finding[] = [];
    for (const prop of domainProperties(sourceFile)) {
      if (!isMoneyName(prop.name) || !isPlainNumberOrString(prop.typeText)) continue;
      findings.push(
        hit(
          'primitive-money',
          'P2',
          filePath,
          `${prop.name} is typed ${prop.typeText}. Money is an amount and a currency, not a bare number or string.`,
          'Use a value object. Record it in the DOMAIN.md value-objects table.',
          prop.line,
        ),
      );
    }
    return findings;
  },
};

export const primitiveIdRule: Rule = {
  id: 'primitive-id',
  name: 'Primitive Id',
  description: 'Opt-in. A domain field ending in Id typed string. Stays off until layout.primitiveIds is true.',
  severity: 'P3',
  check(sourceFile, _project, config): Finding[] {
    if (config.layout?.primitiveIds !== true) return [];
    const filePath = sourceFile.getFilePath();
    if (!dddContext(config, filePath) || !inDomain(filePath)) return [];
    const findings: Finding[] = [];
    for (const prop of domainProperties(sourceFile)) {
      if (!/Id$/.test(prop.name) || !isPlainString(prop.typeText)) continue;
      findings.push(
        hit(
          'primitive-id',
          'P3',
          filePath,
          `${prop.name} is a plain string. This check is opt-in via layout.primitiveIds.`,
          'Give the id its own type, or leave layout.primitiveIds unset.',
          prop.line,
        ),
      );
    }
    return findings;
  },
};

export const aggregateConstructionRule: Rule = {
  id: 'aggregate-construction',
  name: 'Aggregate Construction',
  description: 'A configured aggregate root with a public constructor or without create() and rehydrate().',
  severity: 'P2',
  check(sourceFile, _project, config): Finding[] {
    const filePath = sourceFile.getFilePath();
    const owner = dddContext(config, filePath);
    if (!owner || !inDomain(filePath)) return [];
    const roots = new Set(contextAggregates(config, owner[0]).map((ref) => ref.name));
    if (roots.size === 0) return [];
    const findings: Finding[] = [];
    for (const cls of sourceFile.getClasses()) {
      const name = cls.getName();
      if (!name || !roots.has(name)) continue;
      const ctor = cls.getConstructors()[0];
      const hidden = ctor
        ?.getModifiers()
        .some((modifier) => modifier.getText() === 'private' || modifier.getText() === 'protected');
      const staticNames = new Set(cls.getStaticMethods().map((method) => method.getName()));
      if (!hidden || !staticNames.has('create') || !staticNames.has('rehydrate')) {
        findings.push(
          hit(
            'aggregate-construction',
            'P2',
            filePath,
            `${name} needs a private constructor, static create(), and static rehydrate().`,
            'create() enforces invariants for a new root. rehydrate() rebuilds one from storage.',
            cls.getStartLineNumber(),
          ),
        );
      }
    }
    return findings;
  },
};

export const multiAggregateTransactionRule: Rule = {
  id: 'multi-aggregate-transaction',
  name: 'Multi Aggregate Transaction',
  description: 'One transaction callback writes ORM entities of two aggregates, unless an ignore cites an ADR.',
  severity: 'P2',
  check(sourceFile, _project, config): Finding[] {
    const filePath = sourceFile.getFilePath();
    if (!dddContext(config, filePath)) return [];
    if (ignoredWithAdr(config, 'multi-aggregate-transaction', filePath)) return [];
    const refs = aggregateRefs(config).filter((ref) => ref.orms.length > 0);
    if (refs.length < 2) return [];
    const findings: Finding[] = [];
    for (const call of sourceFile.getDescendantsOfKind(SyntaxKind.CallExpression)) {
      const expr = call.getExpression();
      const name =
        expr.getKind() === SyntaxKind.PropertyAccessExpression
          ? expr.asKindOrThrow(SyntaxKind.PropertyAccessExpression).getName()
          : expr.getText();
      if (name !== 'transaction' && name !== 'startTransaction') continue;
      const body = call.getText();
      const seen = new Set<string>();
      for (const ref of refs) {
        if (ref.orms.some((orm) => new RegExp(`\\b${orm}\\b`).test(body))) seen.add(`${ref.context}.${ref.name}`);
      }
      if (seen.size < 2) continue;
      findings.push(
        hit(
          'multi-aggregate-transaction',
          'P2',
          filePath,
          `This transaction writes ${[...seen].join(' and ')}. One transaction belongs to one aggregate.`,
          'Reference the other aggregate by id, or add an ignore whose reason cites an ADR.',
          call.getStartLineNumber(),
        ),
      );
    }
    return findings;
  },
};

export const repositoryNonRootRule: Rule = {
  id: 'repository-non-root',
  name: 'Repository Non Root',
  description: 'A repository whose name is not a configured aggregate root.',
  severity: 'P2',
  check(sourceFile, _project, config): Finding[] {
    const filePath = sourceFile.getFilePath();
    const owner = dddContext(config, filePath);
    if (!owner) return [];
    const subject = repositorySubject(filePath);
    if (!subject) return [];
    const roots = contextAggregates(config, owner[0]);
    if (roots.length === 0) return [];
    if (roots.some((ref) => sameAggregateName(subject, ref.name))) return [];
    return [
      hit(
        'repository-non-root',
        'P2',
        filePath,
        `Repository "${subject}" is not a configured root in "${owner[0]}".`,
        'Keep a repository for the aggregate root only. List that root under contexts.<name>.aggregates.',
        1,
      ),
    ];
  },
};

export const repositoryOwnsTransactionRule: Rule = {
  id: 'repository-owns-transaction',
  name: 'Repository Owns Transaction',
  description: 'A repository adapter opens a transaction. The use case owns the transaction.',
  severity: 'P2',
  check(sourceFile, _project, config): Finding[] {
    const filePath = sourceFile.getFilePath();
    if (!dddContext(config, filePath)) return [];
    if (layerOf(filePath) !== 'infrastructure') return [];
    if (!norm(filePath).endsWith('.repository.ts')) return [];
    const findings: Finding[] = [];
    for (const call of sourceFile.getDescendantsOfKind(SyntaxKind.CallExpression)) {
      const expr = call.getExpression();
      const name =
        expr.getKind() === SyntaxKind.PropertyAccessExpression
          ? expr.asKindOrThrow(SyntaxKind.PropertyAccessExpression).getName()
          : expr.getText();
      if (name !== 'transaction' && name !== 'startTransaction') continue;
      findings.push(
        hit(
          'repository-owns-transaction',
          'P2',
          filePath,
          'This repository opens a transaction. The use case owns the commit.',
          'Move transaction() to the use case. The repository saves the root it is given.',
          call.getStartLineNumber(),
        ),
      );
    }
    return findings;
  },
};

export const glossaryDriftRule: Rule = {
  id: 'glossary-drift',
  name: 'Glossary Drift',
  description: 'A class, file, route, or table name uses a forbidden synonym from DOMAIN.md.',
  severity: 'P3',
  check(sourceFile, _project, config): Finding[] {
    const filePath = sourceFile.getFilePath();
    if (!dddContext(config, filePath)) return [];
    const banned = readGlossarySynonyms(config, filePath);
    if (banned.length === 0) return [];
    const findings: Finding[] = [];
    const base = path.posix.basename(norm(filePath), '.ts');
    for (const word of banned) {
      if (textHasToken(base, word)) {
        findings.push(
          hit(
            'glossary-drift',
            'P3',
            filePath,
            `File name uses forbidden synonym "${word}".`,
            'Use the glossary code name. Forbidden synonyms stay out of file names, classes, routes, and tables.',
            1,
          ),
        );
      }
    }
    for (const cls of sourceFile.getClasses()) {
      const name = cls.getName() ?? '';
      for (const word of banned) {
        if (!textHasToken(name, word)) continue;
        findings.push(
          hit(
            'glossary-drift',
            'P3',
            filePath,
            `Class ${name} uses forbidden synonym "${word}".`,
            'Rename it to the glossary code name.',
            cls.getStartLineNumber(),
          ),
        );
      }
      for (const decorator of cls.getDecorators()) {
        if (decorator.getName() !== 'Controller' && decorator.getName() !== 'Entity') continue;
        const arg = decorator.getArguments()[0]?.getText() ?? '';
        for (const word of banned) {
          if (!textHasToken(arg, word)) continue;
          findings.push(
            hit(
              'glossary-drift',
              'P3',
              filePath,
              `${decorator.getName()} name uses forbidden synonym "${word}".`,
              'Use the glossary code name in the route or table.',
              decorator.getStartLineNumber(),
            ),
          );
        }
      }
    }
    return findings;
  },
};

export const undeclaredRelationshipRule: Rule = {
  id: 'undeclared-relationship',
  name: 'Undeclared Relationship',
  description: 'A dependency with no relationship type, including a legacy mayImport string.',
  severity: 'P3',
  check(sourceFile, project, config): Finding[] {
    const filePath = sourceFile.getFilePath();
    const owner = dddContext(config, filePath);
    if (!owner) return [];
    if (!isFirstMatch(sourceFile, project, (candidate) => dddContext(config, candidate)?.[0] === owner[0])) {
      return [];
    }
    const declared = new Set((owner[1].dependsOn ?? []).map((dep) => dep.context));
    const findings: Finding[] = [];
    for (const name of owner[1].mayImport ?? []) {
      if (declared.has(name)) continue;
      findings.push(
        hit(
          'undeclared-relationship',
          'P3',
          filePath,
          `Context "${owner[0]}" may import "${name}" with no relationship type.`,
          'Add dependsOn with customer-supplier, conformist, anticorruption-layer, shared-kernel, separate-ways, or open-host.',
          1,
        ),
      );
    }
    for (const dep of owner[1].dependsOn ?? []) {
      if (dep.relationship) continue;
      findings.push(
        hit(
          'undeclared-relationship',
          'P3',
          filePath,
          `Context "${owner[0]}" depends on "${dep.context}" with no relationship type.`,
          'Name the relationship. separate-ways allows no import.',
          1,
        ),
      );
    }
    return findings;
  },
};

export const relationshipViolationRule: Rule = {
  id: 'relationship-violation',
  name: 'Relationship Violation',
  description:
    'An upstream import from a layer the relationship forbids. customer-supplier stays out of domain and presentation. anticorruption-layer stays in infrastructure. separate-ways allows none.',
  severity: 'P1',
  check(sourceFile, _project, config): Finding[] {
    const filePath = sourceFile.getFilePath();
    const owner = dddContext(config, filePath);
    if (!owner) return [];
    const findings: Finding[] = [];
    for (const imp of sourceFile.getImportDeclarations()) {
      const spec = imp.getModuleSpecifierValue();
      const target = targetContext(config, filePath, spec);
      if (!target || target[0] === owner[0]) continue;
      const dep = owner[1].dependsOn?.find((item) => item.context === target[0]);
      if (!dep?.relationship) continue;
      if (layerAllowed(filePath, dep.relationship)) continue;
      const where = layerOf(filePath) ?? 'the context root';
      findings.push(
        hit(
          'relationship-violation',
          'P1',
          filePath,
          `${where} imports "${target[0]}" under ${dep.relationship}. That relationship does not allow this layer.`,
          'customer-supplier: application or infrastructure. anticorruption-layer: infrastructure only. separate-ways: no import. conformist, shared-kernel, and open-host: any layer.',
          imp.getStartLineNumber(),
        ),
      );
    }
    return findings;
  },
};

export const missingContractTestRule: Rule = {
  id: 'missing-contract-test',
  name: 'Missing Contract Test',
  description: 'A customer-supplier pair with no .contract.spec.ts in the upstream context.',
  severity: 'P3',
  check(sourceFile, project, config): Finding[] {
    const filePath = sourceFile.getFilePath();
    const owner = dddContext(config, filePath);
    if (!owner) return [];
    const pairs = (owner[1].dependsOn ?? []).filter((dep) => dep.relationship === 'customer-supplier');
    if (pairs.length === 0) return [];
    if (!isFirstMatch(sourceFile, project, (candidate) => dddContext(config, candidate)?.[0] === owner[0])) {
      return [];
    }
    const root = projectRootFromFile(filePath);
    if (!root) return [];
    const findings: Finding[] = [];
    for (const dep of pairs) {
      const upstream = config.contexts?.[dep.context];
      if (!upstream?.path) continue;
      const status = contractSpecStatus(root, upstream.path);
      if (status !== false) continue;
      findings.push(
        hit(
          'missing-contract-test',
          'P3',
          filePath,
          `customer-supplier from "${owner[0]}" to "${dep.context}" has no .contract.spec.ts in the upstream context.`,
          `Add a contract spec under ${trimPath(upstream.path)}/. The upstream owns the contract.`,
          1,
        ),
      );
    }
    return findings;
  },
};

export const eventNamingRule: Rule = {
  id: 'event-naming',
  name: 'Event Naming',
  description: 'A domain event under domain/.../events/ whose name is not past tense.',
  severity: 'P3',
  check(sourceFile, _project, config): Finding[] {
    const filePath = sourceFile.getFilePath();
    if (!dddContext(config, filePath)) return [];
    const parts = (relFromSrc(filePath) ?? norm(filePath)).split('/');
    if (!parts.includes('events') || !parts.includes('domain')) return [];
    const findings: Finding[] = [];
    const fileToken = lastToken(path.posix.basename(norm(filePath), '.ts'));
    if (fileToken && !isPastTense(fileToken)) {
      findings.push(
        hit(
          'event-naming',
          'P3',
          filePath,
          `Event file "${fileToken}" is not past tense.`,
          'Name the fact that already happened: InvoiceIssued, not IssueInvoice.',
          1,
        ),
      );
    }
    for (const cls of sourceFile.getClasses()) {
      const name = cls.getName();
      if (!name) continue;
      const token = lastToken(name);
      if (isPastTense(token)) continue;
      findings.push(
        hit(
          'event-naming',
          'P3',
          filePath,
          `Event class ${name} is not past tense.`,
          'Use a past-tense name. Dispatch only after the use case commits.',
          cls.getStartLineNumber(),
        ),
      );
    }
    return findings;
  },
};

export const modelRules: Rule[] = [
  primitiveMoneyRule,
  primitiveIdRule,
  aggregateConstructionRule,
  multiAggregateTransactionRule,
  repositoryNonRootRule,
  repositoryOwnsTransactionRule,
  glossaryDriftRule,
  undeclaredRelationshipRule,
  relationshipViolationRule,
  missingContractTestRule,
  eventNamingRule,
];
