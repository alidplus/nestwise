const PREFIX = /^[A-Z]{2,5}$/;

/** First letters of the context name, lengthened until it is not already taken. */
export function defaultSpecPrefix(contextName: string, taken: ReadonlySet<string> = new Set()): string {
  const letters = contextName.replace(/[^a-z]/gi, '').toUpperCase();
  const parts = contextName
    .split('-')
    .map((part) => part.replace(/[^a-z]/gi, ''))
    .filter(Boolean);
  const initials = parts.length >= 2 ? parts.map((part) => part[0] ?? '').join('') : letters.slice(0, 3);
  let preferred = initials.toUpperCase();
  if (preferred.length > 5) preferred = preferred.slice(0, 5);
  if (preferred.length < 2) preferred = (letters + 'XX').slice(0, 2);

  const candidates = [preferred];
  for (let length = preferred.length + 1; length <= 5 && length <= letters.length; length++) {
    candidates.push(letters.slice(0, length));
  }
  for (let size = 2; size <= Math.min(5, letters.length); size++) {
    for (let start = 0; start + size <= letters.length; start++) {
      candidates.push(letters.slice(start, start + size));
    }
  }
  for (const candidate of candidates) {
    if (PREFIX.test(candidate) && !taken.has(candidate)) return candidate;
  }
  return preferred;
}

/** Uppercase form when it is 2 to 5 letters, otherwise undefined. */
export function normalizeSpecPrefix(raw: string | undefined): string | undefined {
  if (!raw || !raw.trim()) return undefined;
  const upper = raw.trim().toUpperCase();
  return PREFIX.test(upper) ? upper : undefined;
}

export function explicitPrefixIssue(raw: string | undefined): string | undefined {
  if (raw === undefined || raw.trim() === '') return undefined;
  if (normalizeSpecPrefix(raw)) return undefined;
  return `specPrefix "${raw.trim()}" must be 2 to 5 letters.`;
}

export function effectiveSpecPrefix(contextName: string, specPrefix: string | undefined): string {
  return normalizeSpecPrefix(specPrefix) ?? defaultSpecPrefix(contextName);
}
