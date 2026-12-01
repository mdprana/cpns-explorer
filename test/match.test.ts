import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { decodeFeed, type WireFeed } from '../lib/wire.ts';
import {
  filterRows, matchEducation, matchToken, parseAge, parseQuery, resolveChip, type Filters,
} from '../lib/match.ts';
import { levelOf, normalizeKey } from '../lib/text.ts';

const { rows } = decodeFeed(JSON.parse(readFileSync(new URL('../data/snapshot.json', import.meta.url), 'utf8')) as WireFeed);
const baseFilters = (over: Partial<Filters> = {}): Filters => ({
  q: '', level: null, instansi: '', jabatan: '', lokasi: '', jenis: '', age: null, ...over,
});

test('BALI does not match BALIKPAPAN', () => {
  const bali = rows.filter((r) => r.lokasi.some((l) => l.includes('BALIKPAPAN')));
  assert.ok(bali.length > 0);
  const hit = filterRows(bali, baseFilters({ lokasi: 'BALI' }));
  assert.equal(hit.exact.length, 0);
  const hit2 = filterRows(rows, baseFilters({ lokasi: 'BALIKPAPAN' }));
  assert.ok(hit2.exact.length > 0);
});

test('INFORMATIKA has 5 exact tokens in snapshot', () => {
  const q = parseQuery('INFORMATIKA');
  const tokens = new Set<string>();
  for (const r of rows) for (const t of r.pendidikan) if (matchToken(t, q, null) === 'exact') tokens.add(t);
  assert.equal(tokens.size, 5);
  assert.deepEqual([...tokens].sort(), ['D-III INFORMATIKA', 'D-IV INFORMATIKA', 'S-1 INFORMATIKA', 'S-2 INFORMATIKA', 'S-3 INFORMATIKA']);
});

test('S-1 INFORMATIKA is not D-III INFORMATIKA', () => {
  const q = parseQuery('S-1 INFORMATIKA');
  assert.equal(q.ok && q.level, 'S-1');
  assert.equal(matchToken('S-1 INFORMATIKA', q, 'S-1'), 'exact');
  assert.equal(matchToken('D-III INFORMATIKA', q, 'S-1'), null);
  const withChip = filterRows(rows, baseFilters({ q: 'INFORMATIKA', level: 'S-1' }));
  for (const h of withChip.exact) assert.ok(h.exact.every((t) => t === 'S-1 INFORMATIKA'));
});

test('chip conflict resets to text level with note', () => {
  const q = parseQuery('S-1 INFORMATIKA');
  const r = resolveChip(q, 'D-III');
  assert.equal(r.level, 'S-1');
  assert.equal(r.note, 'Jenjang mengikuti teks: S-1');
  const out = filterRows(rows, baseFilters({ q: 'S-1 INFORMATIKA', level: 'D-III' }));
  assert.equal(out.note, 'Jenjang mengikuti teks: S-1');
});

test('<3 chars no search, 81 chars rejected', () => {
  assert.equal(parseQuery('in').ok, false);
  assert.equal(parseQuery('  a  ').ok, false);
  assert.deepEqual(parseQuery('x'.repeat(81)), { ok: false, reason: 'long' });
  assert.equal(parseQuery('x'.repeat(80)).ok, true);
  const noSearch = filterRows(rows, baseFilters({ q: 'in' }));
  assert.equal(noSearch.exact.length, rows.length);
});

test('age 35 kept for 18-35, 36 dropped', () => {
  const target = rows.find((r) => r.usiaMin <= 18 && r.usiaMax === 35)!;
  assert.ok(target);
  assert.equal(filterRows([target], baseFilters({ age: 35 })).exact.length, 1);
  assert.equal(filterRows([target], baseFilters({ age: 36 })).exact.length, 0);
  assert.equal(parseAge('35'), 35);
  assert.equal(parseAge('14'), null);
  assert.equal(parseAge('3'), null);
});

test('SMA chip covers SLTA, SMK, and SMU rows', () => {
  const hit = filterRows(rows, baseFilters({ level: 'SMA' }));
  const smaOnly = rows.filter((r) => r.pendidikan.some((t) => levelOf(normalizeKey(t)) === 'SMA'));
  assert.ok(hit.exact.length > smaOnly.length);
  assert.ok(hit.exact.some((h) => h.v.pendidikan.some((t) => levelOf(normalizeKey(t)) === 'SMK')));
});

test('related matches excluded from exact list', () => {
  const q = parseQuery('INFORMATIKA');
  assert.equal(matchToken('S-1 TEKNIK INFORMATIKA', q, null), 'related');
  const r = rows.find((r) => r.pendidikan.includes('S-1 TEKNIK INFORMATIKA'))!;
  const m = matchEducation(r, q, null);
  assert.equal(m.exact.length, 0);
  assert.ok(m.related.includes('S-1 TEKNIK INFORMATIKA'));
});
