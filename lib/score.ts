import { compareTo, isSuppressed, type HistoryGroup, type Verdict } from './history.ts';

export const BOUNDS = { twk: 150, tiu: 175, tkp: 225 } as const;
export const UMUM_THRESHOLD = { twk: 65, tiu: 80, tkp: 166 } as const;

export type Part = keyof typeof BOUNDS;
export type Scores = Record<Part, number>;

export function parseScore(part: Part, raw: unknown): { ok: true; value: number } | { ok: false; error: string } {
  const v = typeof raw === 'string' ? (raw.trim() === '' ? NaN : Number(raw)) : raw;
  if (typeof v !== 'number' || !Number.isFinite(v) || !Number.isInteger(v)) {
    return { ok: false, error: `${part.toUpperCase()} harus bilangan bulat` };
  }
  if (v < 0 || v > BOUNDS[part]) return { ok: false, error: `${part.toUpperCase()} harus 0 sampai ${BOUNDS[part]}` };
  return { ok: true, value: v };
}

export function parseScores(raw: Record<Part, unknown>): { ok: true; scores: Scores; total: number } | { ok: false; errors: Partial<Record<Part, string>> } {
  const errors: Partial<Record<Part, string>> = {};
  const scores = {} as Scores;
  for (const p of Object.keys(BOUNDS) as Part[]) {
    const r = parseScore(p, raw[p]);
    if (r.ok) scores[p] = r.value;
    else errors[p] = r.error;
  }
  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, scores, total: scores.twk + scores.tiu + scores.tkp };
}

export function thresholds(jenisFormasi: string, s: Scores) {
  if (jenisFormasi !== 'UMUM') return { applicable: false as const, note: 'ambang batas jenis ini berbeda, lihat KepmenPAN-RB 321/2024' };
  return {
    applicable: true as const,
    parts: (Object.keys(UMUM_THRESHOLD) as Part[]).map((p) => ({ part: p, ref: UMUM_THRESHOLD[p], verdict: compareTo(s[p], UMUM_THRESHOLD[p]) })),
  };
}

export const WORDING: Record<Verdict, string> = { above: 'di atas', equal: 'sama dengan', below: 'di bawah' };

export type Comparison = { label: string; verdict: Verdict; text: string };

export function compareSkd(total: number, g: HistoryGroup): Comparison[] {
  const out: Comparison[] = [];
  const skd = g.scores.skd_total;
  if (skd && !isSuppressed(skd) && typeof skd.median === 'number') {
    const v = compareTo(total, skd.median);
    out.push({ label: 'median', verdict: v, text: `${WORDING[v]} median SKD 2024` });
  }
  const low = g.selected_min.skd_total_lowest_pl;
  if (low && !isSuppressed(low) && typeof low.value === 'number') {
    const v = compareTo(total, low.value);
    out.push({
      label: 'terendah',
      verdict: v,
      text: `${WORDING[v]} nilai SKD terendah yang masuk SKB 2024 (ada nilai sama di batas; peringkat memakai kriteria tambahan)`,
    });
  }
  return out;
}
