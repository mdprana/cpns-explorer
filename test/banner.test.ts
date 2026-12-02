import test from 'node:test';
import assert from 'node:assert/strict';
import { banner, wita, ageHours, STALE_HOURS } from '../lib/banner.ts';
import type { FeedMeta } from '../lib/wire.ts';

const meta = (over: Partial<FeedMeta> = {}): FeedMeta => ({
  acquired_at: '2026-11-30T06:13:00Z',
  source: 'live',
  cpns_rows: 7243,
  seats: 91596,
  invalid_rows: 0,
  excluded_non_cpns: 2012,
  ...over,
});

const NOW = Date.parse('2026-11-30T06:13:00Z');

test('live fresh banner states acquisition time', () => {
  const b = banner(meta(), NOW);
  assert.equal(b.kind, 'fresh');
  assert.match(b.text, /^Data portal diambil /);
  assert.match(b.text, /WITA$/);
  assert.ok(!b.text.includes('lebih dari 2 jam'));
});

test('live older than 2h is stale', () => {
  const m = meta({ acquired_at: '2026-11-30T03:00:00Z' });
  assert.ok(ageHours(m.acquired_at, NOW) > STALE_HOURS);
  const b = banner(m, NOW);
  assert.equal(b.kind, 'stale');
  assert.match(b.text, /^Data portal diambil /);
  assert.match(b.text, /Server SSCASN BKN sedang tidak merespons, jadi data belum bisa diperbarui/);
  assert.equal(b.text.split('WITA').length - 1, 1);
});

test('live exactly 2h is not stale', () => {
  const m = meta({ acquired_at: '2026-11-30T04:13:00Z' });
  assert.equal(ageHours(m.acquired_at, NOW), 2);
  assert.equal(banner(m, NOW).kind, 'fresh');
});

test('snapshot banner wins over live age rule', () => {
  const m = meta({ source: 'snapshot', acquired_at: '2026-11-30T03:00:00Z' });
  const b = banner(m, NOW);
  assert.equal(b.kind, 'snapshot');
  assert.match(b.text, /^Data portal diambil /);
  assert.match(b.text, /dari salinan tersimpan/);
  assert.match(b.text, /Server SSCASN BKN sedang tidak merespons, jadi data belum bisa diperbarui/);
  assert.equal(b.text.split('WITA').length - 1, 1);
});

test('banner surfaces skipped invalid rows', () => {
  const b = banner(meta({ invalid_rows: 3 }), NOW);
  assert.equal(b.kind, 'fresh');
  assert.match(b.text, /3 formasi tidak ditampilkan/);
});

test('banner never claims realtime', () => {
  for (const m of [meta(), meta({ source: 'snapshot' }), meta({ acquired_at: '2026-11-29T00:00:00Z' })]) {
    const t = banner(m, NOW).text.toLowerCase();
    for (const w of ['realtime', 'real-time', 'live', 'push', 'terbaru saat ini']) {
      assert.ok(!t.includes(w), `banner must not contain ${w}: ${t}`);
    }
  }
});

test('wita renders UTC+8 wall time', () => {
  assert.equal(wita('2026-11-30T06:13:00Z'), '30 Nov 2026, 14:13 WITA');
  assert.equal(wita('2026-11-29T23:30:00Z'), '30 Nov 2026, 07:30 WITA');
  assert.ok(!wita('2026-11-30T06:13:00Z').includes('WIB'));
});

import { sourceNote } from '../lib/banner.ts';

test('sourceNote is one line, one date format, outage cause only for snapshot and stale', () => {
  const snap = sourceNote(meta({ source: 'snapshot' }), 'snapshot');
  assert.match(snap, /30 Nov 2026, 14:13 WITA/);
  assert.match(snap, /Server SSCASN BKN sedang tidak merespons, jadi data belum bisa diperbarui/);
  assert.equal(snap.split('WITA').length - 1, 1);
  const fresh = sourceNote(meta(), 'fresh');
  assert.ok(!fresh.includes('tidak merespons'));
  assert.match(sourceNote(meta({ invalid_rows: 2 }), 'fresh'), /2 formasi tidak ditampilkan/);
});
