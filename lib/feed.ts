import { splitTokens, stripTags } from './text.ts';
import {
  encodeFeed, decodeFeed, serializeFeed, readCappedText, validateRow, MAX_BODY,
  type FeedMeta, type Vacancy, type WireFeed,
} from './wire.ts';

export const UPSTREAM_URL = 'https://api-rekrutmen.bkn.go.id/portal/api/spf/01a1f6d0-b9de-7098-8ffc-ea929f5ad285';
export const BASELINE_ROWS = 21429;
export const TIMEOUT_MS = 20_000;

export type RawRow = Record<string, unknown>;

export class FeedError extends Error {}

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const optInt = (v: unknown) => (v === null || (typeof v === 'number' && Number.isInteger(v)) ? v : undefined);

export function projectRow(raw: unknown): { row: Vacancy } | { error: string } {
  if (!isObj(raw)) return { error: 'not an object' };
  const r = raw;
  const need = ['id', 'instansi', 'jenis_formasi', 'jabatan_kode', 'nama_jabatan', 'lokasi_formasi', 'nama_pendidikan'];
  for (const k of need) if (typeof r[k] !== 'string') return { error: `bad ${k}` };
  if (r.group_pendidikan !== null && typeof r.group_pendidikan !== 'string') return { error: 'bad group_pendidikan' };
  if (r.jobdesc !== null && typeof r.jobdesc !== 'string') return { error: 'bad jobdesc' };
  for (const k of ['jumlah', 'usia_min', 'usia_max']) {
    if (typeof r[k] !== 'number' || !Number.isInteger(r[k])) return { error: `bad ${k}` };
  }
  const gajiMin = optInt(r.penghasilan_min);
  const gajiMax = optInt(r.penghasilan_max);
  if (gajiMin === undefined || gajiMax === undefined) return { error: 'bad penghasilan' };
  let disabilitas: boolean | null;
  if (r.is_disabilitas === '1') disabilitas = true;
  else if (r.is_disabilitas === '0') disabilitas = false;
  else if (r.is_disabilitas === null) disabilitas = null;
  else return { error: 'bad is_disabilitas' };
  if (r.is_butuh_str !== '1' && r.is_butuh_str !== null) return { error: 'bad is_butuh_str' };
  if (!Array.isArray(r.persyaratan)) return { error: 'bad persyaratan' };
  const syarat: { text: string; mandatory: boolean }[] = [];
  for (const s of r.persyaratan as unknown[]) {
    if (!isObj(s) || typeof s.nama !== 'string' || (s.mandatory !== 0 && s.mandatory !== 1)) {
      return { error: 'bad persyaratan item' };
    }
    syarat.push({ text: stripTags(s.nama), mandatory: s.mandatory === 1 });
  }
  const row: Vacancy = {
    id: r.id as string,
    instansi: r.instansi as string,
    jenis: r.jenis_formasi as string,
    jabatanKode: r.jabatan_kode as string,
    jabatan: r.nama_jabatan as string,
    lokasi: splitTokens(r.lokasi_formasi as string),
    jumlah: r.jumlah as number,
    usiaMin: r.usia_min as number,
    usiaMax: r.usia_max as number,
    pendidikan: splitTokens(r.nama_pendidikan as string, true),
    jenjang: r.group_pendidikan === null ? [] : splitTokens(r.group_pendidikan as string),
    jobdesc: r.jobdesc === null ? null : stripTags(r.jobdesc as string),
    gajiMin,
    gajiMax,
    disabilitas,
    butuhStr: r.is_butuh_str === '1',
    syarat,
  };
  const bad = validateRow(row);
  return bad ? { error: bad } : { row };
}

export type Accepted = { rows: Vacancy[]; invalid: number; excluded: number };

export function acceptFeed(body: unknown, baseline = BASELINE_ROWS): Accepted {
  if (!isObj(body) || body.status !== 200 || body.error !== false || !Array.isArray(body.data)) {
    throw new FeedError('bad envelope');
  }
  const rows: Vacancy[] = [];
  const ids = new Set<string>();
  let invalid = 0;
  let excluded = 0;
  for (const raw of body.data as unknown[]) {
    if (isObj(raw) && typeof raw.jenis_pengadaan === 'string' && raw.jenis_pengadaan !== 'CPNS') {
      excluded++;
      continue;
    }
    if (isObj(raw) && typeof raw.id === 'string') {
      if (ids.has(raw.id)) throw new FeedError('duplicate id');
      ids.add(raw.id);
    }
    if (!isObj(raw) || raw.jenis_pengadaan !== 'CPNS') {
      invalid++;
      continue;
    }
    const p = projectRow(raw);
    if ('row' in p) rows.push(p.row);
    else invalid++;
  }
  if (invalid * 100 > rows.length + invalid) throw new FeedError('too many invalid rows');
  if (rows.length * 2 < baseline) throw new FeedError('too few valid rows');
  return { rows, invalid, excluded };
}

export function buildWire(a: Accepted, acquiredAt: string, source: FeedMeta['source']): { wire: WireFeed; text: string } {
  let seats = 0;
  for (const r of a.rows) seats += r.jumlah;
  const meta: FeedMeta = {
    acquired_at: acquiredAt, source, cpns_rows: a.rows.length, seats,
    invalid_rows: a.invalid, excluded_non_cpns: a.excluded,
  };
  const wire = encodeFeed(a.rows, meta);
  const text = serializeFeed(wire);
  decodeFeed(JSON.parse(text));
  return { wire, text };
}

export async function fetchUpstream(timeoutMs = TIMEOUT_MS): Promise<unknown> {
  const res = await fetch(UPSTREAM_URL, {
    cache: 'no-store',
    signal: AbortSignal.timeout(timeoutMs),
    redirect: 'error',
    headers: { accept: 'application/json', 'user-agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/124 Safari/537.36' },
  });
  if (!res.ok) throw new FeedError(`upstream status ${res.status}`);
  return JSON.parse(await readCappedText(res, MAX_BODY));
}

export async function acquireLive(timeoutMs = TIMEOUT_MS, now: () => Date = () => new Date()) {
  const body = await fetchUpstream(timeoutMs);
  const accepted = acceptFeed(body);
  return buildWire(accepted, now().toISOString().replace(/\.\d{3}Z$/, 'Z'), 'live');
}
