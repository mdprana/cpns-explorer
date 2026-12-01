import { titleCaps } from './format.ts';
import type { StatusInfo } from './status.ts';
import type { Vacancy } from './wire.ts';

const bySeats = (a: Vacancy, b: Vacancy) =>
  b.jumlah - a.jumlah || a.instansi.localeCompare(b.instansi) || a.jabatan.localeCompare(b.jabatan);

/** The n vacancies with the most seats, ties broken by instansi then jabatan. */
export function topBySeats(rows: readonly Vacancy[], n: number): Vacancy[] {
  return [...rows].sort(bySeats).slice(0, n);
}

/** Most frequent education token in the feed (ties alphabetical); null on an empty feed. */
export function commonToken(rows: readonly Vacancy[]): string | null {
  const freq = new Map<string, number>();
  for (const v of rows) for (const t of new Set(v.pendidikan)) freq.set(t, (freq.get(t) ?? 0) + 1);
  let best: string | null = null;
  let bestN = 0;
  for (const [t, n] of freq) {
    if (n > bestN || (n === bestN && best !== null && t < best)) {
      best = t;
      bestN = n;
    }
  }
  return best;
}

/** Vacancy with the most seats among those that have an exact 2024 match carrying a status. */
export function firstMatched(
  rows: readonly Vacancy[],
  map: ReadonlyMap<string, StatusInfo>,
): { v: Vacancy; info: StatusInfo } | null {
  let best: { v: Vacancy; info: StatusInfo } | null = null;
  for (const v of rows) {
    const info = map.get(v.id);
    if (!info) continue;
    if (!best || bySeats(v, best.v) < 0) best = { v, info };
  }
  return best;
}

/** Top n by seats with one row per instansi, so a demo list does not show n near-identical rows; tops up from the rest when short. */
export function topDistinct(rows: readonly Vacancy[], n: number): Vacancy[] {
  const sorted = [...rows].sort(bySeats);
  const seen = new Set<string>();
  const out = sorted.filter((v) => !seen.has(v.instansi) && seen.add(v.instansi)).slice(0, n);
  for (const v of sorted) if (out.length < n && !out.includes(v)) out.push(v);
  return out;
}

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Placement units without repeating the instansi name (also when embedded, e.g. "PTP - MAHKAMAH AGUNG RI"),
 * case-insensitive duplicates, or a unit that merely extends another (portal lists them broad to narrow).
 * ALL-CAPS units are rendered title case.
 */
export function penempatan(v: Pick<Vacancy, 'instansi' | 'lokasi'>, n = 2): string {
  const own = new RegExp(esc(v.instansi.trim()), 'i');
  const seen = new Set<string>();
  const units: string[] = [];
  for (const l of v.lokasi) {
    const u = l.replace(own, ' ').replace(/\s+/g, ' ').replace(/^[\s\-\u2013:,]+|[\s\-\u2013:,]+$/g, '');
    if (u !== '' && !seen.has(u.toLowerCase())) {
      seen.add(u.toLowerCase());
      units.push(titleCaps(u));
    }
  }
  const kept = units.filter((u, i) => !units.some((o, j) => j !== i && o !== u && u.toLowerCase().includes(o.toLowerCase())));
  return kept.slice(-n).join(', ');
}
