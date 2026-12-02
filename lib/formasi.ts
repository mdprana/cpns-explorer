import type { Vacancy } from './wire.ts';
import { matchLokasi, matchWords } from './match.ts';

export type FormasiGroup = { key: string; instansi: string; jabatanKode: string; jabatan: string; rows: Vacancy[]; seats: number };
const upper = (s: string) => s.trim().normalize('NFKC').toUpperCase();
export const groupKey = (v: Vacancy) => JSON.stringify([upper(v.instansi), v.jabatanKode.trim(), upper(v.jabatan)]);

export function groupFormasi(rows: readonly Vacancy[]) {
  const groups = new Map<string, FormasiGroup>();
  const ids = new Map<string, string>();
  const titles = new Map<string, Set<string>>();
  for (const v of rows) {
    const serialized = JSON.stringify(v);
    const previous = ids.get(v.id);
    if (previous !== undefined) {
      if (previous !== serialized) throw new Error(`Conflicting vacancy ID: ${v.id}`);
      continue;
    }
    ids.set(v.id, serialized);
    const key = groupKey(v);
    const pair = JSON.stringify([upper(v.instansi), v.jabatanKode.trim()]);
    const names = titles.get(pair) ?? new Set<string>();
    names.add(upper(v.jabatan));
    titles.set(pair, names);
    let group = groups.get(key);
    if (!group) {
      group = { key, instansi: v.instansi, jabatanKode: v.jabatanKode, jabatan: v.jabatan, rows: [], seats: 0 };
      groups.set(key, group);
    }
    group.rows.push(v);
    group.seats += v.jumlah;
  }
  return { groups, collisions: [...titles].filter(([, names]) => names.size > 1).map(([pair]) => pair) };
}

export type GroupSummary = {
  key: string; instansi: string; jabatan: string; jabatanKode: string;
  seats: number; placements: number; pendidikan: string[];
  gajiMin: number | null; gajiMax: number | null; gajiUnknown: number;
  usiaMin: number; usiaMax: number; jenis: string[];
};

export function summarizeGroup(g: FormasiGroup): GroupSummary {
  const known = g.rows.filter((v) => v.gajiMin !== null && v.gajiMax !== null);
  return {
    key: g.key, instansi: g.instansi, jabatan: g.jabatan, jabatanKode: g.jabatanKode,
    seats: g.seats, placements: g.rows.length,
    pendidikan: [...new Set(g.rows.flatMap((v) => v.pendidikan))],
    gajiMin: known.length ? Math.min(...known.map((v) => v.gajiMin!)) : null,
    gajiMax: known.length ? Math.max(...known.map((v) => v.gajiMax!)) : null,
    gajiUnknown: g.rows.length - known.length,
    usiaMin: Math.min(...g.rows.map((v) => v.usiaMin)),
    usiaMax: Math.max(...g.rows.map((v) => v.usiaMax)),
    jenis: [...new Set(g.rows.map((v) => v.jenis))],
  };
}

export function filterPlacements(rows: readonly Vacancy[], query: string): Vacancy[] {
  if (!query.trim()) return [...rows];
  return rows.filter((v) => matchLokasi(v, query) || matchWords(v.pendidikan.join(' '), query) || matchWords(v.jenis, query));
}

export function restoreSelection(raw: string | null): string[] {
  try {
    const value: unknown = JSON.parse(raw ?? 'null');
    return Array.isArray(value) ? [...new Set(value.filter((id): id is string => typeof id === 'string' && id.length > 0))].slice(0, 3) : [];
  } catch { return []; }
}

export function readSelection(read: () => string | null): string[] {
  try { return restoreSelection(read()); } catch { return []; }
}

export function availableSelection(ids: readonly string[], available: ReadonlySet<string>): string[] {
  return ids.filter((id) => available.has(id));
}

export function toggleSelection(ids: readonly string[], id: string): string[] {
  if (ids.includes(id)) return ids.filter((item) => item !== id);
  return ids.length < 3 ? [...ids, id] : [...ids];
}
