import { parse } from 'yaml';

export type SpecStatus = 'draft' | 'accepted' | 'superseded';

const STATUSES = new Set<SpecStatus>(['draft', 'accepted', 'superseded']);
const PREFIX = /^[A-Z]{2,5}$/;
const FEATURE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const ID_HEADING = /^([A-Z]{2,5})-(\d{2,})(?:\s+(\S.*))?$/;
const SHORT_ID = /^([A-Z]{2,5})-(\d)(?:\s+\S.*)?$/;

export interface SpecFrontMatter {
  context?: string;
  feature?: string;
  prefix?: string;
  status?: string;
  version?: number;
  updated?: string;
  changedBy: string[];
  supersededBy?: string;
  retired: string[];
}

export interface SpecCriterion {
  /** Set when the heading is `PREFIX-NN` with at least two digits. */
  id?: string;
  title: string;
  line: number;
  given?: string;
  when?: string;
  then?: string;
  mapsTo?: string;
  verifiedBy?: string;
  /** Full text under the heading, for later rules. */
  body: string;
  /** Set when the heading is almost an id but uses fewer than two digits. */
  shortId?: string;
}

export interface SpecSection {
  heading: string;
  line: number;
  body: string;
}

export interface SpecDocument {
  /** Absolute path. */
  file: string;
  text: string;
  frontMatter?: SpecFrontMatter;
  /** Problems in the front matter itself. Empty when it parsed cleanly. */
  frontMatterProblems: string[];
  criteria: SpecCriterion[];
  sections: SpecSection[];
}

export function parseSpec(file: string, text: string): SpecDocument {
  const normalized = text.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
  const split = splitFrontMatter(normalized);
  const read = split.raw === undefined ? { problems: split.problems } : readFrontMatter(split.raw);
  const problems = split.raw === undefined ? split.problems : [...split.problems, ...read.problems];
  const { sections, criteria } = parseBody(split.bodyLines, split.bodyStartLine);
  return {
    file,
    text: normalized,
    frontMatter: read.matter,
    frontMatterProblems: problems,
    criteria,
    sections,
  };
}

function splitFrontMatter(text: string): {
  raw?: string;
  bodyLines: string[];
  bodyStartLine: number;
  problems: string[];
} {
  const lines = text.split('\n');
  if (lines[0]?.trim() !== '---') {
    return { bodyLines: lines, bodyStartLine: 1, problems: ['Spec has no front matter.'] };
  }
  let end = -1;
  for (let index = 1; index < lines.length; index++) {
    if (lines[index]?.trim() === '---') {
      end = index;
      break;
    }
  }
  if (end < 0) {
    return { bodyLines: lines, bodyStartLine: 1, problems: ['Spec front matter does not close with ---.'] };
  }
  return {
    raw: lines.slice(1, end).join('\n'),
    bodyLines: lines.slice(end + 1),
    bodyStartLine: end + 2,
    problems: [],
  };
}

function readFrontMatter(raw: string): { matter?: SpecFrontMatter; problems: string[] } {
  let value: unknown;
  try {
    value = parse(raw);
  } catch {
    return { problems: ['Spec front matter is not valid YAML.'] };
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return { problems: ['Spec front matter must be a mapping.'] };
  }
  const record = value as Record<string, unknown>;
  const problems: string[] = [];

  const context = requireString(record, 'context', problems);
  const feature = requireString(record, 'feature', problems);
  const prefix = requireString(record, 'prefix', problems);
  const status = requireString(record, 'status', problems);
  const updated = requireString(record, 'updated', problems);
  const version = optionalVersion(record, problems);
  const changedBy = optionalPaths(record['changed-by'], 'changed-by', problems);
  const supersededBy = optionalPath(record['superseded-by'], 'superseded-by', problems);
  const retired = optionalPaths(record.retired, 'retired', problems);

  if (feature !== undefined && !FEATURE.test(feature)) {
    problems.push(`Spec front matter feature "${feature}" must be kebab-case.`);
  }
  if (prefix !== undefined && !PREFIX.test(prefix.toUpperCase())) {
    problems.push(`Spec front matter prefix "${prefix}" must be 2 to 5 letters.`);
  }
  if (status !== undefined && !STATUSES.has(status as SpecStatus)) {
    problems.push(`Spec front matter status is "${status}". Use draft, accepted, or superseded.`);
  }
  if (updated !== undefined && !DATE.test(updated)) problems.push('Spec front matter updated must be YYYY-MM-DD.');

  return {
    matter: {
      context,
      feature,
      prefix: prefix?.toUpperCase(),
      status,
      version,
      updated,
      changedBy: changedBy ?? [],
      supersededBy,
      retired: retired ?? [],
    },
    problems,
  };
}

function requireString(record: Record<string, unknown>, key: string, problems: string[]): string | undefined {
  if (!(key in record) || record[key] === undefined || record[key] === null || record[key] === '') {
    problems.push(`Spec front matter is missing ${key}.`);
    return undefined;
  }
  if (typeof record[key] !== 'string' || !(record[key] as string).trim()) {
    problems.push(`Spec front matter ${key} must be a string.`);
    return undefined;
  }
  return (record[key] as string).trim();
}

function optionalVersion(record: Record<string, unknown>, problems: string[]): number | undefined {
  if (!('version' in record) || record.version === undefined || record.version === null || record.version === '') {
    problems.push('Spec front matter is missing version.');
    return undefined;
  }
  const value = record.version;
  const number =
    typeof value === 'number' ? value : typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : Number.NaN;
  if (!Number.isInteger(number) || number < 1) {
    problems.push('Spec front matter version must be an integer of 1 or more.');
    return undefined;
  }
  return number;
}

function optionalPaths(value: unknown, key: string, problems: string[]): string[] | undefined {
  if (value === undefined || value === null) return [];
  if (typeof value === 'string' && value.trim()) return [value.trim()];
  if (!Array.isArray(value) || value.some((item) => typeof item !== 'string')) {
    problems.push(`Spec front matter ${key} must be a list of paths.`);
    return [];
  }
  return value.map((item) => item.trim()).filter(Boolean);
}

function optionalPath(value: unknown, key: string, problems: string[]): string | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  if (typeof value !== 'string' || !value.trim()) {
    problems.push(`Spec front matter ${key} must be a path.`);
    return undefined;
  }
  return value.trim();
}

function parseBody(bodyLines: string[], bodyStartLine: number): { sections: SpecSection[]; criteria: SpecCriterion[] } {
  const sections: SpecSection[] = [];
  let heading = '';
  let headingLine = 0;
  let bucket: string[] = [];

  const flush = (): void => {
    if (!heading) return;
    sections.push({ heading, line: headingLine, body: bucket.join('\n').trim() });
  };

  bodyLines.forEach((line, index) => {
    const match = /^##\s+(.+?)\s*$/.exec(line);
    if (!match) {
      if (heading) bucket.push(line);
      return;
    }
    flush();
    heading = match[1] ?? '';
    headingLine = bodyStartLine + index;
    bucket = [];
  });
  flush();

  const criteriaSection = sections.find((section) => section.heading.toLowerCase() === 'criteria');
  if (!criteriaSection) return { sections, criteria: [] };

  const criteria = parseCriteria(bodyLines, bodyStartLine, bucketStartOf(bodyLines, bodyStartLine, criteriaSection));
  return { sections, criteria };
}

function bucketStartOf(bodyLines: string[], bodyStartLine: number, section: SpecSection): number {
  const index = section.line - bodyStartLine;
  return index + 1;
}

function parseCriteria(bodyLines: string[], bodyStartLine: number, startIndex: number): SpecCriterion[] {
  const criteria: SpecCriterion[] = [];
  let current: { title: string; id?: string; shortId?: string; line: number; lines: string[] } | undefined;
  let inCriteria = false;

  for (let index = 0; index < bodyLines.length; index++) {
    const line = bodyLines[index] ?? '';
    const lineNo = bodyStartLine + index;
    if (/^##\s+/.test(line)) {
      if (inCriteria) break;
      if (/^##\s+criteria\s*$/i.test(line)) inCriteria = true;
      continue;
    }
    if (!inCriteria || index < startIndex) continue;
    const heading = /^###\s+(.+?)\s*$/.exec(line);
    if (heading) {
      if (current) criteria.push(finishCriterion(current));
      const text = heading[1] ?? '';
      const id = ID_HEADING.exec(text);
      const shortId = id ? undefined : SHORT_ID.exec(text);
      current = {
        title: id ? (id[3] ?? '').trim() : shortId ? text.replace(/^([A-Z]{2,5})-(\d)\s*/, '').trim() : text,
        id: id ? `${id[1]}-${id[2]}` : undefined,
        shortId: shortId ? `${shortId[1]}-${shortId[2]}` : undefined,
        line: lineNo,
        lines: [],
      };
      continue;
    }
    if (current) current.lines.push(line);
  }
  if (current) criteria.push(finishCriterion(current));
  return criteria;
}

function finishCriterion(current: { title: string; id?: string; shortId?: string; line: number; lines: string[] }): SpecCriterion {
  const body = current.lines.join('\n').trim();
  return {
    id: current.id,
    shortId: current.shortId,
    title: current.title,
    line: current.line,
    body,
    given: firstLabeled(current.lines, 'Given'),
    when: firstLabeled(current.lines, 'When'),
    then: firstLabeled(current.lines, 'Then'),
    mapsTo: firstField(current.lines, 'Maps to'),
    verifiedBy: firstField(current.lines, 'Verified by'),
  };
}

function firstLabeled(lines: string[], label: string): string | undefined {
  const match = lines.map((line) => new RegExp(`^${label}\\s+(.+)$`).exec(line.trim())).find(Boolean);
  return match?.[1]?.trim();
}

function firstField(lines: string[], label: string): string | undefined {
  const match = lines.map((line) => new RegExp(`^${label}:\\s*(.+)$`).exec(line.trim())).find(Boolean);
  return match?.[1]?.trim();
}
