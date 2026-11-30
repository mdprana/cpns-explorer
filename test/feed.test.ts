import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { acceptFeed, projectRow, fetchUpstream, acquireLive, FeedError } from '../lib/feed.ts';

const raw = JSON.parse(readFileSync(new URL('./fixtures/sscasn-slice-2026-11-30.json', import.meta.url), 'utf8'));
const cpns = (raw.data as Record<string, unknown>[]).find((r) => r.jenis_pengadaan === 'CPNS')!;
const pppk = (raw.data as Record<string, unknown>[]).find((r) => r.jenis_pengadaan === 'PPPK Guru')!;
const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x));
const env = (data: unknown[], extra: Record<string, unknown> = {}) => ({ status: 200, error: false, data, ...extra });

test('envelope errors reject', () => {
  assert.throws(() => acceptFeed({ status: 500, error: true, data: [cpns] }), FeedError);
  assert.throws(() => acceptFeed({ status: 200, error: true, data: [cpns] }), FeedError);
  assert.throws(() => acceptFeed({ status: 200, error: false, data: {} }), FeedError);
});

const manyValid = (n: number) => Array.from({ length: n }, (_, i) => ({ ...clone(cpns), id: `ok-${i}` }));
const acceptOneBad = (patch: Record<string, unknown>, n = 100) =>
  acceptFeed(env([...manyValid(n), { ...clone(cpns), ...patch }]), 1);

test('wrong typed required row is invalid', () => {
  assert.equal(acceptOneBad({ jumlah: '3' }).invalid, 1);
  assert.equal(acceptOneBad({ usia_min: '18' }).invalid, 1);
  assert.equal(acceptOneBad({ persyaratan: 'x' }).invalid, 1);
});

test('CPNS null education invalid, PPPK null education excluded not invalid', () => {
  const a = acceptOneBad({ nama_pendidikan: null });
  assert.equal(a.invalid, 1);
  assert.equal(a.excluded, 0);
  assert.equal(pppk.nama_pendidikan, null);
  const b = acceptFeed(env([pppk, ...manyValid(100)]), 1);
  assert.equal(b.invalid, 0);
  assert.equal(b.excluded, 1);
  assert.equal(b.rows.length, 100);
});

test('ids stay strings (leading zero preserved)', () => {
  const r = projectRow({ ...clone(cpns), id: '0012345' });
  assert.ok('row' in r && r.row.id === '0012345' && typeof r.row.id === 'string');
});

test('duplicate id rejects the whole feed (CPNS duplicates)', () => {
  assert.throws(() => acceptFeed(env([clone(cpns), clone(cpns)])), /duplicate/);
});

test('>1% invalid rejects, exactly 1% does not', () => {
  const bad = { ...clone(cpns), jumlah: -1 };
  const many = Array.from({ length: 100 }, (_, i) => ({ ...clone(cpns), id: `ok-${i}` }));
  assert.throws(() => acceptFeed(env([...many, bad, { ...bad, id: 'b2' }]), 1), /too many invalid/);
  const onePct = acceptFeed(env([...many, bad]), 1);
  assert.equal(onePct.invalid, 1);
});

test('<50% bootstrap baseline rejects', () => {
  const rows = Array.from({ length: 3621 }, (_, i) => ({ ...clone(cpns), id: `r-${i}` }));
  assert.throws(() => acceptFeed(env(rows), 7243), /too few valid/);
  const ok = Array.from({ length: 3622 }, (_, i) => ({ ...clone(cpns), id: `r-${i}` }));
  assert.equal(acceptFeed(env(ok), 7243).rows.length, 3622);
});

test('unknown flag string is invalid', () => {
  for (const patch of [{ is_disabilitas: '2' }, { is_butuh_str: '0' }]) {
    assert.equal(acceptOneBad(patch).invalid, 1);
  }
});

const badError = (patch: Record<string, unknown>): string => {
  const r = projectRow({ ...clone(cpns), ...patch });
  return 'error' in r ? r.error : '';
};

test('length caps invalidate rows', () => {
  const patches = [
    { id: 'x'.repeat(65) },
    { nama_jabatan: 'x'.repeat(201) },
    { lokasi_formasi: 'x'.repeat(501) },
    { nama_pendidikan: 'S-1 ' + 'x'.repeat(198) },
    { jobdesc: 'x'.repeat(5001) },
    { persyaratan: Array.from({ length: 21 }, () => ({ nama: 'a', mandatory: 0 })) },
    { persyaratan: [{ nama: 'x'.repeat(2001), mandatory: 1 }] },
  ];
  for (const patch of patches) {
    assert.equal('error' in projectRow({ ...clone(cpns), ...patch }), true, JSON.stringify(patch).slice(0, 40));
  }
  assert.equal(badError({ jumlah: 10_001 }), 'bad jumlah');
  assert.equal(badError({ usia_max: 71 }), 'bad usiaMax');
  assert.equal(badError({ usia_min: 40, usia_max: 30 }), 'usia min>max');
  assert.equal(badError({ penghasilan_min: 9, penghasilan_max: 1 }), 'gaji min>max');
  assert.match(badError({ penghasilan_min: 100_000_001 }), /gajiMin/);
});

test('timeout/abort throws', async () => {
  const saved = globalThis.fetch;
  globalThis.fetch = ((_u: unknown, init: RequestInit) =>
    new Promise((_, reject) => {
      init.signal!.addEventListener('abort', () => reject(init.signal!.reason));
    })) as typeof fetch;
  const hold = setTimeout(() => {}, 500);
  try {
    await assert.rejects(fetchUpstream(20), /abort|time/i);
  } finally {
    clearTimeout(hold);
    globalThis.fetch = saved;
  }
});

test('rejected response does not replace last good snapshot', async () => {
  const before = readFileSync(new URL('../data/snapshot.json', import.meta.url));
  const saved = globalThis.fetch;
  globalThis.fetch = (async () => new Response(JSON.stringify({ status: 200, error: false, data: [{ id: 1 }] }))) as typeof fetch;
  try {
    await assert.rejects(acquireLive(1000));
  } finally {
    globalThis.fetch = saved;
  }
  assert.deepEqual(readFileSync(new URL('../data/snapshot.json', import.meta.url)), before);
});
