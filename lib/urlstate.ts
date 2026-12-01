import { LEVELS } from './text.ts';
import { STATUSES, type Status } from './status.ts';

export const PAGE_SIZE = 50;
export const PAGE_SIZES = [10, 50, 100] as const;
export const SORTS = ['kursi', 'jabatan'] as const;
export type Sort = (typeof SORTS)[number];

export const SORT_LABEL: Record<Sort, string> = {
  kursi: 'Kursi terbanyak',
  jabatan: 'Jabatan A-Z',
};

export type UrlState = {
  q: string;
  level: string | null;
  instansi: string;
  jabatan: string;
  lokasi: string;
  jenis: string;
  age: number | null;
  status: Status | null;
  sort: Sort;
  size: number;
  page: number;
};

export const EMPTY: UrlState = {
  q: '', level: null, instansi: '', jabatan: '', lokasi: '', jenis: '', age: null, status: null,
  sort: 'kursi', size: PAGE_SIZE, page: 1,
};

const LEVEL_SET: ReadonlySet<string> = new Set<string>(LEVELS);
const STATUS_SET: ReadonlySet<string> = new Set<string>(STATUSES);
const SORT_SET: ReadonlySet<string> = new Set<string>(SORTS);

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
  const rawSort = params.get('sort');
  const sort = rawSort && SORT_SET.has(rawSort) ? (rawSort as Sort) : 'kursi';
  const rawSize = Number(params.get('size'));
  const size = (PAGE_SIZES as readonly number[]).includes(rawSize) ? rawSize : PAGE_SIZE;
  const pageNum = Number(params.get('page'));
  const page = Number.isInteger(pageNum) && pageNum >= 1 ? pageNum : 1;
  return { q, level, instansi, jabatan, lokasi, jenis, age, status, sort, size, page };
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
  if (s.sort !== 'kursi') p.set('sort', s.sort);
  if (s.size !== PAGE_SIZE) p.set('size', String(s.size));
  if (s.page > 1) p.set('page', String(s.page));
  return p.toString();
}

/** True when the state carries no filter at all (used to hide the filter panel). */
export function isEmptyState(s: UrlState): boolean {
  return s.q === '' && s.level === null && s.instansi === '' && s.jabatan === '' && s.lokasi === '' &&
    s.jenis === '' && s.age === null && s.status === null && s.page === 1;
}

/** Rail and status filters that narrow the result set, excluding free-text query, paging, and sorting. */
export function activeFilterCount(s: UrlState): number {
  let n = 0;
  if (s.level) n++;
  if (s.instansi) n++;
  if (s.jabatan) n++;
  if (s.lokasi) n++;
  if (s.jenis) n++;
  if (s.age !== null) n++;
  if (s.status) n++;
  return n;
}
