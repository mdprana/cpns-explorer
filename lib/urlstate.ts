import { LEVELS } from './text.ts';
import { STATUSES, type Status } from './status.ts';

export const PAGE_SIZE = 50;

export type UrlState = {
  q: string;
  level: string | null;
  instansi: string;
  jabatan: string;
  lokasi: string;
  jenis: string;
  age: number | null;
  status: Status | null;
  page: number;
};

export const EMPTY: UrlState = {
  q: '', level: null, instansi: '', jabatan: '', lokasi: '', jenis: '', age: null, status: null, page: 1,
};

const LEVEL_SET: ReadonlySet<string> = new Set<string>(LEVELS);
const STATUS_SET: ReadonlySet<string> = new Set<string>(STATUSES);

/**
 * Parse query state. Unknown or malformed values are dropped, so a shared link can never
 * smuggle an unexpected value into filters (spec section 6).
 */
export function parseUrlState(params: URLSearchParams, known: { instansi?: ReadonlySet<string>; jenis?: ReadonlySet<string> } = {}): UrlState {
  const q = (params.get('q') ?? '').slice(0, 80);
  const rawLevel = params.get('level');
  const level = rawLevel && LEVEL_SET.has(rawLevel) ? rawLevel : null;
  const instansi = known.instansi?.has(params.get('instansi') ?? '') ? (params.get('instansi') as string) : '';
  const jenis = known.jenis?.has(params.get('jenis') ?? '') ? (params.get('jenis') as string) : '';
  const jabatan = (params.get('jabatan') ?? '').slice(0, 80);
  const lokasi = (params.get('lokasi') ?? '').slice(0, 80);
  const ageRaw = params.get('age');
  const ageNum = ageRaw === null || ageRaw === '' ? null : Number(ageRaw);
  const age = ageNum !== null && Number.isInteger(ageNum) && ageNum >= 15 && ageNum <= 70 ? ageNum : null;
  const rawStatus = params.get('status');
  const status = rawStatus && STATUS_SET.has(rawStatus) ? (rawStatus as Status) : null;
  const pageNum = Number(params.get('page'));
  const page = Number.isInteger(pageNum) && pageNum >= 1 ? pageNum : 1;
  return { q, level, instansi, jabatan, lokasi, jenis, age, status, page };
}

/** Serialize state back to a query string. Empty values are omitted. */
export function serializeUrlState(s: UrlState): string {
  const p = new URLSearchParams();
  if (s.q) p.set('q', s.q);
  if (s.level) p.set('level', s.level);
  if (s.instansi) p.set('instansi', s.instansi);
  if (s.jabatan) p.set('jabatan', s.jabatan);
  if (s.lokasi) p.set('lokasi', s.lokasi);
  if (s.jenis) p.set('jenis', s.jenis);
  if (s.age !== null) p.set('age', String(s.age));
  if (s.status) p.set('status', s.status);
  if (s.page > 1) p.set('page', String(s.page));
  return p.toString();
}

/** True when the state carries no filter at all (used to hide the filter panel). */
export function isEmptyState(s: UrlState): boolean {
  return s.q === '' && s.level === null && s.instansi === '' && s.jabatan === '' && s.lokasi === '' &&
    s.jenis === '' && s.age === null && s.status === null && s.page === 1;
}
