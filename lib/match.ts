import { applyLevelAlias, containsWords, levelOf, MAX_QUERY, normalizeKey, sameLevel } from './text.ts';
import type { Vacancy } from './wire.ts';

export type Query = { ok: false; reason: 'short' | 'long' } | { ok: true; norm: string; level: string | null; rest: string };

export function parseQuery(input: string): Query {
  if (input.length > MAX_QUERY) return { ok: false, reason: 'long' };
  const norm = applyLevelAlias(normalizeKey(input.replace(/\//g, ' ')));
  if (norm.length < 3) return { ok: false, reason: 'short' };
  const level = levelOf(norm);
  const rest = level ? norm.slice(level.length).trim() : norm;
  return { ok: true, norm, level, rest };
}

export function resolveChip(q: Query, chip: string | null): { level: string | null; note: string | null } {
  if (!q.ok || !q.level) return { level: chip, note: null };
  if (chip && !sameLevel(chip, q.level)) return { level: q.level, note: `Jenjang mengikuti teks: ${q.level}` };
  return { level: q.level, note: null };
}

export type TokenMatch = 'exact' | 'related' | null;

export function matchToken(token: string, q: Query, level: string | null): TokenMatch {
  if (!q.ok) return null;
  const t = normalizeKey(token);
  const tl = levelOf(t);
  if (level && !sameLevel(tl, level)) return null;
  const body = tl ? t.slice(tl.length).trim() : t;
  const want = q.level ? q.rest : q.norm;
  if (want === '') return null;
  if (q.level ? t === q.norm : body === q.norm) return 'exact';
  if (containsWords(body, want)) return 'related';
  return null;
}

export type Matched = { exact: string[]; related: string[] };

export function matchEducation(v: Vacancy, q: Query, level: string | null): Matched {
  const exact: string[] = [];
  const related: string[] = [];
  for (const t of v.pendidikan) {
    const m = matchToken(t, q, level);
    if (m === 'exact') exact.push(t);
    else if (m === 'related') related.push(t);
  }
  return { exact, related };
}

export function matchLokasi(v: Vacancy, text: string): boolean {
  const want = normalizeKey(text);
  return want !== '' && v.lokasi.some((l) => containsWords(normalizeKey(l), want));
}

export function matchWords(haystack: string, text: string): boolean {
  const want = normalizeKey(text);
  return want !== '' && want.split(' ').every((w) => containsWords(normalizeKey(haystack), w));
}

export function ageOk(v: Vacancy, age: number | null): boolean {
  if (age === null) return true;
  return Number.isInteger(age) && age >= 15 && age <= 70 && v.usiaMin <= age && age <= v.usiaMax;
}

export function parseAge(s: string): number | null {
  if (!/^\d{2}$/.test(s.trim())) return null;
  const n = Number(s);
  return n >= 15 && n <= 70 ? n : null;
}

export type Filters = {
  q: string;
  level: string | null;
  instansi: string;
  jabatan: string;
  lokasi: string;
  jenis: string;
  age: number | null;
};

export type Hit = { v: Vacancy; exact: string[]; related: string[] };

export function filterRows(rows: readonly Vacancy[], f: Filters): { exact: Hit[]; related: Hit[]; note: string | null } {
  const q = parseQuery(f.q);
  const { level, note } = resolveChip(q, f.level);
  const exact: Hit[] = [];
  const related: Hit[] = [];
  const searching = q.ok;
  for (const v of rows) {
    if (f.instansi && v.instansi !== f.instansi) continue;
    if (f.jenis && v.jenis !== f.jenis) continue;
    if (f.jabatan && !matchWords(v.jabatan, f.jabatan.slice(0, MAX_QUERY))) continue;
    if (f.lokasi && !matchLokasi(v, f.lokasi.slice(0, MAX_QUERY))) continue;
    if (!ageOk(v, f.age)) continue;
    if (!searching) {
      if (level && !v.pendidikan.some((t) => sameLevel(levelOf(normalizeKey(t)), level))) continue;
      exact.push({ v, exact: [], related: [] });
      continue;
    }
    const m = matchEducation(v, q, level);
    if (m.exact.length) exact.push({ v, ...m });
    else if (m.related.length) related.push({ v, ...m });
  }
  const cmp = (a: Hit, b: Hit) => b.v.jumlah - a.v.jumlah || a.v.instansi.localeCompare(b.v.instansi) || a.v.jabatan.localeCompare(b.v.jabatan);
  exact.sort(cmp);
  related.sort(cmp);
  return { exact, related, note };
}

export function distinctTokens(rows: readonly Vacancy[]): string[] {
  const s = new Set<string>();
  for (const v of rows) for (const t of v.pendidikan) s.add(t);
  return [...s].sort();
}
