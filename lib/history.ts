import history from '../data/history-2024.json' with { type: 'json' };
import crosswalk from '../data/crosswalk-2024.json' with { type: 'json' };
import type { Vacancy } from './wire.ts';

export type Pub = { n: number; missing?: number; suppressed?: unknown; mean?: number | null; median?: number | null; min?: number | null; max?: number | null; value?: number; estimated?: boolean };

export type HistoryGroup = {
  id: string;
  source: string;
  instansi: string;
  jabatan_kode: string;
  jabatan: string;
  lokasi_kode: string;
  lokasi_label: string | null;
  jenis_formasi: string;
  block: number | null;
  stage: string;
  list_type: string;
  counts: Record<string, number>;
  ratios?: Record<string, number>;
  scores: Record<string, Pub>;
  selected_min: Record<string, Pub>;
};

export const GROUPS = history.groups as unknown as HistoryGroup[];
export const SOURCES = history.sources as Record<string, { instansi: string; stage: string; year: number; url?: string; sha256?: string; population: string }>;

const BY_ID = new Map(GROUPS.map((g) => [g.id, g]));

export function groupById(id: string): HistoryGroup | undefined {
  return BY_ID.get(id);
}

export type Crosswalk = Readonly<Record<string, string>>;

export function lookupHistory(vacancyId: string, map: Crosswalk = crosswalk.map, groups: ReadonlyMap<string, HistoryGroup> = BY_ID): HistoryGroup | null {
  if (!Object.hasOwn(map, vacancyId)) return null;
  return groups.get(map[vacancyId]) ?? null;
}

export function isSuppressed(p: Pub | undefined): boolean {
  return !p || p.suppressed !== undefined || p.n < 3;
}

export type Verdict = 'above' | 'equal' | 'below';

export function compareTo(value: number, ref: number): Verdict {
  return value > ref ? 'above' : value < ref ? 'below' : 'equal';
}

export function vacancyMatchesGroup(v: Vacancy, g: HistoryGroup): boolean {
  return v.instansi.toUpperCase() === g.instansi.toUpperCase() && v.jabatanKode === g.jabatan_kode &&
    v.jenis === g.jenis_formasi && v.lokasi.join(' | ') === g.lokasi_label;
}
