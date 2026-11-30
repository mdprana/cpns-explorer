import { stripTags } from './text.ts';

export const WIRE_LIMIT = 4 * 1024 * 1024;
export const MAX_BODY = 64 * 1024 * 1024;

export type Syarat = { text: string; mandatory: boolean };

export type Vacancy = {
  id: string;
  instansi: string;
  jenis: string;
  jabatanKode: string;
  jabatan: string;
  lokasi: string[];
  jumlah: number;
  usiaMin: number;
  usiaMax: number;
  pendidikan: string[];
  jenjang: string[];
  jobdesc: string | null;
  gajiMin: number | null;
  gajiMax: number | null;
  disabilitas: boolean | null;
  butuhStr: boolean;
  syarat: Syarat[];
};

export type FeedMeta = {
  acquired_at: string;
  source: 'snapshot' | 'live';
  cpns_rows: number;
  seats: number;
  invalid_rows: number;
  excluded_non_cpns: number;
};

export type WireFeed = { v: 1; meta: FeedMeta; dicts: unknown[][]; rows: number[][] };

export const FIELDS = [
  'id', 'instansi', 'jenis', 'jabatanKode', 'jabatan', 'lokasi', 'jumlah', 'usiaMin',
  'usiaMax', 'pendidikan', 'jenjang', 'jobdesc', 'gajiMin', 'gajiMax', 'disabilitas',
  'butuhStr', 'syarat',
] as const;

export class WireError extends Error {}

const isStr = (v: unknown, max: number, min = 1): v is string =>
  typeof v === 'string' && v.length >= min && v.length <= max;
const isInt = (v: unknown, lo: number, hi: number): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi;
const isTokens = (v: unknown, min: number, upper: boolean): v is string[] =>
  Array.isArray(v) && v.length >= min && v.length <= 1000 &&
  v.every((t) => isStr(t, 200) && t === t.trim() && (!upper || t === t.toUpperCase()));
const isText = (v: unknown, max: number): v is string =>
  isStr(v, max, 0) && stripTags(v) === v;
const isMoney = (v: unknown) => v === null || isInt(v, 0, 100_000_000);

const COLUMN_CHECKS: ((v: unknown) => boolean)[] = [
  (v) => isStr(v, 64),
  (v) => isStr(v, 200),
  (v) => isStr(v, 100),
  (v) => isStr(v, 64),
  (v) => isStr(v, 200),
  (v) => isTokens(v, 1, false) && v.join(' | ').length <= 500,
  (v) => isInt(v, 1, 10_000),
  (v) => isInt(v, 15, 70),
  (v) => isInt(v, 15, 70),
  (v) => isTokens(v, 1, true),
  (v) => isTokens(v, 0, false),
  (v) => v === null || isText(v, 5000),
  isMoney,
  isMoney,
  (v) => v === null || typeof v === 'boolean',
  (v) => typeof v === 'boolean',
  (v) =>
    Array.isArray(v) && v.length <= 20 &&
    v.every((s) => {
      if (typeof s !== 'object' || s === null || Array.isArray(s)) return false;
      const keys = Object.keys(s);
      const o = s as Record<string, unknown>;
      return keys.length === 2 && 'text' in o && 'mandatory' in o &&
        isText(o.text, 2000) && typeof o.mandatory === 'boolean';
    }),
];

export function validateColumn(col: number, value: unknown): boolean {
  return COLUMN_CHECKS[col](value);
}

export function validateRow(v: unknown): string | null {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return 'not an object';
  const o = v as Record<string, unknown>;
  for (let j = 0; j < FIELDS.length; j++) {
    if (!validateColumn(j, o[FIELDS[j]])) return `bad ${FIELDS[j]}`;
  }
  const r = o as unknown as Vacancy;
  if (r.usiaMin > r.usiaMax) return 'usia min>max';
  if (r.gajiMin !== null && r.gajiMax !== null && r.gajiMin > r.gajiMax) return 'gaji min>max';
  if (r.lokasi.length + r.pendidikan.length + r.jenjang.length > 1000) return 'too many tokens';
  return null;
}

const ISO = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d{1,3})?Z$/;

function validateMeta(m: unknown, rows: Vacancy[]): FeedMeta {
  if (typeof m !== 'object' || m === null || Array.isArray(m)) throw new WireError('meta');
  const o = m as Record<string, unknown>;
  const keys = ['acquired_at', 'source', 'cpns_rows', 'seats', 'invalid_rows', 'excluded_non_cpns'];
  if (Object.keys(o).length !== keys.length || !keys.every((k) => k in o)) throw new WireError('meta keys');
  if (typeof o.acquired_at !== 'string' || !ISO.test(o.acquired_at) || Number.isNaN(Date.parse(o.acquired_at)))
    throw new WireError('meta acquired_at');
  if (o.source !== 'snapshot' && o.source !== 'live') throw new WireError('meta source');
  if (!isInt(o.cpns_rows, 0, 1e7) || !isInt(o.seats, 0, 1e10) || !isInt(o.invalid_rows, 0, 1e7) ||
    !isInt(o.excluded_non_cpns, 0, 1e7)) throw new WireError('meta counts');
  if (o.cpns_rows !== rows.length) throw new WireError('meta cpns_rows mismatch');
  let seats = 0;
  for (const r of rows) seats += r.jumlah;
  if (o.seats !== seats) throw new WireError('meta seats mismatch');
  return o as unknown as FeedMeta;
}

export function encodeFeed(rows: Vacancy[], meta: FeedMeta): WireFeed {
  const dicts: unknown[][] = FIELDS.map(() => []);
  const maps = FIELDS.map(() => new Map<string, number>());
  const out: number[][] = [];
  for (const row of rows) {
    const idx: number[] = [];
    for (let j = 0; j < FIELDS.length; j++) {
      const value = row[FIELDS[j]];
      const key = JSON.stringify(value);
      let i = maps[j].get(key);
      if (i === undefined) {
        i = dicts[j].length;
        maps[j].set(key, i);
        dicts[j].push(value);
      }
      idx.push(i);
    }
    out.push(idx);
  }
  return { v: 1, meta, dicts, rows: out };
}

export function decodeFeed(wire: unknown): { meta: FeedMeta; rows: Vacancy[] } {
  if (typeof wire !== 'object' || wire === null || Array.isArray(wire)) throw new WireError('envelope');
  const w = wire as Record<string, unknown>;
  if (Object.keys(w).length !== 4 || !('v' in w) || !('meta' in w) || !('dicts' in w) || !('rows' in w))
    throw new WireError('envelope keys');
  if (w.v !== 1) throw new WireError('version');
  const dicts = w.dicts;
  if (!Array.isArray(dicts) || dicts.length !== FIELDS.length) throw new WireError('dict count');
  for (let j = 0; j < FIELDS.length; j++) {
    const d: unknown = dicts[j];
    if (!Array.isArray(d)) throw new WireError('dict type');
    for (const value of d) if (!validateColumn(j, value)) throw new WireError(`dict value ${FIELDS[j]}`);
  }
  if (!Array.isArray(w.rows)) throw new WireError('rows');
  const rows: Vacancy[] = [];
  const ids = new Set<string>();
  for (const idx of w.rows as unknown[]) {
    if (!Array.isArray(idx) || idx.length !== FIELDS.length) throw new WireError('row width');
    const row: Record<string, unknown> = {};
    for (let j = 0; j < FIELDS.length; j++) {
      const i: unknown = idx[j];
      const d = dicts[j] as unknown[];
      if (typeof i !== 'number' || !Number.isInteger(i) || i < 0 || i >= d.length) throw new WireError('index');
      row[FIELDS[j]] = d[i];
    }
    const bad = validateRow(row);
    if (bad) throw new WireError(`row: ${bad}`);
    const v = row as unknown as Vacancy;
    if (ids.has(v.id)) throw new WireError('duplicate id');
    ids.add(v.id);
    rows.push(v);
  }
  return { meta: validateMeta(w.meta, rows), rows };
}

export function serializeFeed(wire: WireFeed): string {
  const text = JSON.stringify(wire);
  if (new TextEncoder().encode(text).byteLength > WIRE_LIMIT) throw new WireError('wire over 4 MiB');
  return text;
}

export function parseFeedText(text: string): { meta: FeedMeta; rows: Vacancy[] } {
  if (new TextEncoder().encode(text).byteLength > WIRE_LIMIT) throw new WireError('wire over 4 MiB');
  return decodeFeed(JSON.parse(text));
}

export async function readCappedText(res: Response, cap: number): Promise<string> {
  const declared = Number(res.headers.get('content-length'));
  if (Number.isFinite(declared) && declared > cap) {
    await res.body?.cancel();
    throw new WireError('body over cap');
  }
  if (!res.body) throw new WireError('no body');
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > cap) {
      await reader.cancel();
      throw new WireError('body over cap');
    }
    chunks.push(value);
  }
  const all = new Uint8Array(total);
  let off = 0;
  for (const c of chunks) {
    all.set(c, off);
    off += c.byteLength;
  }
  return new TextDecoder('utf-8', { fatal: true }).decode(all);
}

export async function fetchWire(url: string, signal?: AbortSignal): Promise<{ meta: FeedMeta; rows: Vacancy[] }> {
  const res = await fetch(url, { signal });
  if (!res.ok) throw new WireError(`status ${res.status}`);
  return parseFeedText(await readCappedText(res, WIRE_LIMIT));
}
