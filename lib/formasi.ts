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
