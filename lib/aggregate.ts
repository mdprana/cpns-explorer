import { levelGroup, levelOf, normalizeKey } from './text.ts';
import type { Vacancy } from './wire.ts';

export type Row = { name: string; formasi: number; kursi: number };
export type InstansiRow = Row & { jabatan: number };
export type JenjangRow = Row & { key: string };

export type Aggregate = {
  formasi: number;
  kursi: number;
  instansi: number;
  jabatan: number;
  perInstansi: InstansiRow[];
  perJenjang: JenjangRow[];
  perJenis: Row[];
  topJabatan: Row[];
};

const byKursi = <T extends { kursi: number; name: string }>(a: T, b: T) =>
  b.kursi - a.kursi || a.name.localeCompare(b.name);

function bump<K>(m: Map<K, { formasi: number; kursi: number }>, k: K, seats: number) {
  const e = m.get(k) ?? { formasi: 0, kursi: 0 };
  e.formasi++;
  e.kursi += seats;
  m.set(k, e);
}

/** Portal titles arrive both as "Auditor Ahli Pertama" and "PENELAAH TEKNIS KEBIJAKAN". */
export function displayName(s: string): string {
  if (s !== s.toUpperCase()) return s;
  return s.toLowerCase().replace(/(^|[\s(/-])(\p{L})/gu, (_, p: string, c: string) => p + c.toUpperCase());
}

export function aggregate(rows: readonly Vacancy[], topN = 10): Aggregate {
  const inst = new Map<string, { formasi: number; kursi: number; jab: Set<string> }>();
  const jenjang = new Map<string, { label: string; formasi: number; kursi: number }>();
  const jenis = new Map<string, { formasi: number; kursi: number }>();
  const jab = new Map<string, { name: string; formasi: number; kursi: number }>();
  let kursi = 0;

  for (const v of rows) {
    kursi += v.jumlah;
    const key = normalizeKey(v.jabatan);

    const i = inst.get(v.instansi) ?? { formasi: 0, kursi: 0, jab: new Set<string>() };
    i.formasi++;
    i.kursi += v.jumlah;
    i.jab.add(key);
    inst.set(v.instansi, i);

    bump(jenis, v.jenis, v.jumlah);

    const j = jab.get(key) ?? { name: displayName(v.jabatan), formasi: 0, kursi: 0 };
    j.formasi++;
    j.kursi += v.jumlah;
    jab.set(key, j);

    const seen = new Set<string>();
    for (const t of v.pendidikan) {
      const level = levelOf(normalizeKey(t));
      if (!level) continue;
      const g = levelGroup(level);
      if (seen.has(g.key)) continue;
      seen.add(g.key);
      const e = jenjang.get(g.key) ?? { label: g.label, formasi: 0, kursi: 0 };
      e.formasi++;
      e.kursi += v.jumlah;
      jenjang.set(g.key, e);
    }
  }

  return {
    formasi: rows.length,
    kursi,
    instansi: inst.size,
    jabatan: jab.size,
    perInstansi: [...inst].map(([name, e]) => ({ name, formasi: e.formasi, kursi: e.kursi, jabatan: e.jab.size })).sort(byKursi),
    perJenjang: [...jenjang].map(([key, e]) => ({ key, name: e.label, formasi: e.formasi, kursi: e.kursi })).sort(byKursi),
    perJenis: [...jenis].map(([name, e]) => ({ name, ...e })).sort(byKursi),
    topJabatan: [...jab.values()].sort(byKursi).slice(0, topN),
  };
}

/** Integer percent of part in whole; 0 when whole is 0. */
export function percent(part: number, whole: number): number {
  return whole > 0 ? Math.round((part / whole) * 100) : 0;
}
