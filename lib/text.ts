export const MAX_QUERY = 80;

export const LEVELS = [
  'S-1', 'S-2', 'S-3', 'D-I', 'D-III', 'D-IV', 'PROFESI', 'DOKTER', 'SLTA',
  'SMA', 'SMK', 'SMU', 'AKADEMI', 'MADRASAH', 'SPP', 'SUPM',
] as const;

const LEVEL_SET: ReadonlySet<string> = new Set(LEVELS);

export type LevelGroup = { key: string; label: string; values: readonly string[] };

const LEVEL_GROUPS: readonly LevelGroup[] = [
  { key: 'SLTA', label: 'SMA/SMK', values: ['SLTA', 'SMA', 'SMK', 'SMU'] },
  { key: 'SPP', label: 'SPP/SUPM', values: ['SPP', 'SUPM'] },
];

const LEVEL_GROUP_BY_VALUE = new Map<string, LevelGroup>();
for (const group of LEVEL_GROUPS) {
  for (const value of group.values) LEVEL_GROUP_BY_VALUE.set(value, group);
}

/** Map a data level to its display group while keeping the exact data value addressable. */
export function levelGroup(level: string): LevelGroup {
  return LEVEL_GROUP_BY_VALUE.get(level) ?? { key: level, label: level, values: [level] };
}

export function sameLevel(a: string | null | undefined, b: string | null | undefined): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return levelGroup(a).key === levelGroup(b).key;
}

const LEVEL_ALIASES: Readonly<Record<string, string>> = {
  S1: 'S-1', S2: 'S-2', S3: 'S-3', D1: 'D-I', DI: 'D-I', D3: 'D-III', DIII: 'D-III',
  D4: 'D-IV', DIV: 'D-IV', 'D-1': 'D-I', 'D-3': 'D-III', 'D-4': 'D-IV',
};

export function stripTags(s: string): string {
  return s.replace(/\r\n/g, '\n').replace(/<[^>]*>/g, '');
}

export function splitTokens(s: string, upper = false): string[] {
  return s.split(' | ').map((p) => (upper ? p.trim().toUpperCase() : p.trim()));
}

export function normalizeKey(s: string): string {
  return s
    .toUpperCase()
    .replace(/['`’‘]/g, '')
    .replace(/[^\p{L}\p{N}\s-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function levelOf(norm: string): string | null {
  const first = norm.split(' ', 1)[0];
  return first && LEVEL_SET.has(first) ? first : null;
}

export function applyLevelAlias(norm: string): string {
  const i = norm.indexOf(' ');
  const first = i < 0 ? norm : norm.slice(0, i);
  const alias = LEVEL_ALIASES[first];
  return alias ? alias + (i < 0 ? '' : norm.slice(i)) : norm;
}

export function containsWords(haystack: string, needle: string): boolean {
  return needle !== '' && ` ${haystack} `.includes(` ${needle} `);
}
