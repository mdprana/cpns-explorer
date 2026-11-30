export type Stats =
  | { n: number; missing: number; mean: number | null; median: number | null; min: number | null; max: number | null }
  | { n: number; missing: number; suppressed: true };

export const MIN_N = 3;

const round3 = (x: number) => Math.round(x * 1000) / 1000;

export function stats(input: readonly (number | null | undefined)[]) {
  const xs: number[] = [];
  let missing = 0;
  for (const x of input) {
    if (typeof x === 'number' && Number.isFinite(x)) xs.push(x);
    else missing++;
  }
  xs.sort((a, b) => a - b);
  const n = xs.length;
  if (n === 0) return { n: 0, missing, mean: null, median: null, min: null, max: null };
  const mid = n >> 1;
  const median = n % 2 ? xs[mid] : (xs[mid - 1] + xs[mid]) / 2;
  const mean = xs.reduce((a, b) => a + b, 0) / n;
  return { n, missing, mean: round3(mean), median: round3(median), min: xs[0], max: xs[n - 1] };
}

export function publishable(s: ReturnType<typeof stats>, k = MIN_N): Stats {
  return s.n >= k ? s : { n: s.n, missing: s.missing, suppressed: true };
}

export function dedupe<T>(rows: readonly T[], key: (r: T) => string): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const r of rows) {
    const k = key(r);
    if (!seen.has(k)) {
      seen.add(k);
      out.push(r);
    }
  }
  return out;
}

const SAFE = new Set(['n', 'missing', 'suppressed', 'estimated']);
const BANNED_KEYS = /nama_peserta|^nama$|no_peserta|nik|nip|no_hp|^hp$|telepon|email|alamat|tgl|lahir|ipk|registr/i;
const ID16_17 = /(?<!\d)\d{16,17}(?!\d)/;
const PHONE = /(?:\+62|62|0)8[1-9]\d{6,11}/;
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;
const STREET = /\b(?:jl|jln|jalan)\.?\s/i;

export function leaks(obj: unknown, path = '$'): string[] {
  const out: string[] = [];
  if (Array.isArray(obj)) {
    obj.forEach((v, i) => out.push(...leaks(v, `${path}[${i}]`)));
  } else if (typeof obj === 'object' && obj !== null) {
    const o = obj as Record<string, unknown>;
    if (typeof o.n === 'number' && Number.isInteger(o.n) && o.n < MIN_N) {
      const extra = Object.keys(o).filter((k) => !SAFE.has(k));
      if (extra.length) out.push(`${path}: n=${o.n} exposes ${extra.sort().join(',')}`);
    }
    for (const [k, v] of Object.entries(o)) {
      if (BANNED_KEYS.test(k)) out.push(`${path}.${k}: banned key`);
      out.push(...leaks(v, `${path}.${k}`));
    }
  } else if (typeof obj === 'string') {
    const hits: string[] = [];
    if (ID16_17.test(obj)) hits.push('16/17-digit id');
    if (PHONE.test(obj)) hits.push('phone number');
    if (EMAIL.test(obj)) hits.push('email');
    if (STREET.test(obj)) hits.push('street address');
    if (hits.length) out.push(`${path}: ${hits.join(', ')}`);
  }
  return out;
}
