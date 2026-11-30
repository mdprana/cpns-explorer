import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { decodeFeed, encodeFeed, serializeFeed, parseFeedText, WireError, type Vacancy, type WireFeed } from '../lib/wire.ts';

const snap = JSON.parse(readFileSync(new URL('../data/snapshot.json', import.meta.url), 'utf8')) as WireFeed;
const { meta, rows } = decodeFeed(snap);
const one = rows[0];
const singleMeta = { ...meta, cpns_rows: 1, seats: one.jumlah };
const base = (): WireFeed => encodeFeed([one], singleMeta);

test('version not 1 rejects', () => {
  const w = base() as unknown as Record<string, unknown>;
  w.v = 2;
  assert.throws(() => decodeFeed(w), /version/);
});

test('dictionary count/type/value caps', () => {
  const w = base() as unknown as WireFeed & { dicts: unknown[][] };
  w.dicts.pop();
  assert.throws(() => decodeFeed(w), /dict count/);
  const w2 = base() as unknown as { dicts: unknown };
  w2.dicts = 'x';
  assert.throws(() => decodeFeed(w2), /dict count/);
  const w3 = base();
  w3.dicts[5][0] = 'x'.repeat(501);
  assert.throws(() => decodeFeed(w3), /dict value lokasi/);
  const w4 = base();
  w4.dicts[6][0] = 0;
  assert.throws(() => decodeFeed(w4), /dict value jumlah/);
});

test('missing/extra row indices', () => {
  const short = base();
  short.rows[0].pop();
  assert.throws(() => decodeFeed(short), /row width/);
  const long = base();
  long.rows[0].push(0);
  assert.throws(() => decodeFeed(long), /row width/);
});

test('bool/fraction/negative/out-of-range index rejects', () => {
  for (const bad of [true, false, 0.5, -1, 99]) {
    const w = base();
    (w.rows[0] as unknown as unknown[])[0] = bad;
    assert.throws(() => decodeFeed(w), /index/, String(bad));
  }
});

test('duplicate id rejects feed decode', () => {
  const w = encodeFeed([one, one], { ...meta, cpns_rows: 2, seats: one.jumlah * 2 });
  assert.throws(() => decodeFeed(w), /duplicate id/);
});

test('invalid meta rejects', () => {
  assert.throws(() => decodeFeed({ ...base(), meta: { ...singleMeta, source: 'x' } }), /meta source/);
  assert.throws(() => decodeFeed({ ...base(), meta: { ...singleMeta, acquired_at: '2026-01-01' } }), /acquired_at/);
  assert.throws(() => decodeFeed({ ...base(), meta: { ...singleMeta, cpns_rows: 2 } }), /cpns_rows/);
  assert.throws(() => decodeFeed({ ...base(), meta: { ...singleMeta, seats: 0 } }), /seats/);
  assert.throws(() => decodeFeed({ ...base(), meta: { ...singleMeta, extra: 1 } }), /meta keys/);
});

test('wrong envelope keys', () => {
  assert.throws(() => decodeFeed(null), WireError);
  assert.throws(() => decodeFeed([]), WireError);
  assert.throws(() => decodeFeed({ ...base(), extra: 1 }), /envelope keys/);
});

test('over 4 MiB wire rejects, empty codec control ok', () => {
  const big = 'x'.repeat(4 * 1024 * 1024 + 1);
  assert.throws(() => parseFeedText(JSON.stringify({ v: 1, meta, dicts: [], rows: [], pad: big })), /4 MiB/);
  const empty = encodeFeed([], { ...meta, cpns_rows: 0, seats: 0 });
  assert.deepEqual(decodeFeed(empty).rows, []);
  assert.deepEqual(decodeFeed(encodeFeed([], { ...meta, cpns_rows: 0, seats: 0 })).meta, { ...meta, cpns_rows: 0, seats: 0 });
});

test('null/bool/array order round-trip', () => {
  const v: Vacancy = {
    ...one, jobdesc: null, gajiMin: null, gajiMax: null, disabilitas: null, butuhStr: false,
    lokasi: ['B', 'A', 'B'], pendidikan: ['S-1 X', 'S-1 X'], jenjang: [],
    syarat: [{ text: 'x', mandatory: true }, { text: 'x', mandatory: false }],
  };
  const w = encodeFeed([v, { ...v, id: one.id + '-2' }], { ...meta, cpns_rows: 2, seats: v.jumlah * 2 });
  const round = decodeFeed(JSON.parse(serializeFeed(w)));
  assert.deepEqual(round.rows, [v, { ...v, id: one.id + '-2' }]);
  assert.equal(round.rows[0].jobdesc, null);
  assert.equal(round.rows[0].disabilitas, null);
  const t = decodeFeed(JSON.parse(serializeFeed(encodeFeed([{ ...v, disabilitas: false, jobdesc: 'j' }], { ...singleMeta, seats: v.jumlah }))));
  assert.equal(t.rows[0].disabilitas, false);
});
