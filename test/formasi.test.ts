import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { decodeFeed, type WireFeed } from '../lib/wire.ts';
import { availableSelection, filterPlacements, groupFormasi, groupKey, readSelection, restoreSelection, summarizeGroup, toggleSelection } from '../lib/formasi.ts';

const { rows } = decodeFeed(JSON.parse(readFileSync(new URL('../data/snapshot.json', import.meta.url), 'utf8')) as WireFeed);
const base = rows[0];

test('group identity, collisions and duplicates', () => {
  const variants = [base, { ...base, id: 'b', instansi: base.instansi + ' OTHER' }, { ...base, id: 'c', jabatan: base.jabatan + ' OTHER' }, { ...base, id: 'd', jabatanKode: base.jabatanKode + '1' }, { ...base, id: 'e', jenis: 'OTHER', pendidikan: ['OTHER'] }];
  const { groups, collisions } = groupFormasi([...variants, base]);
  assert.equal(groups.size, 4);
  assert.equal(collisions.length, 1);
  assert.equal([...groups.values()].reduce((n, g) => n + g.seats, 0), variants.reduce((n, v) => n + v.jumlah, 0));
  assert.throws(() => groupFormasi([base, { ...base, jumlah: base.jumlah + 1 }]));
  assert.equal(groupFormasi([]).groups.size, 0);
  const group = [...groups.values()].find((g) => g.rows.length === 2)!;
  assert.deepEqual(filterPlacements(group.rows, 'OTHER').map((v) => v.id), ['e']);
  assert.equal(group.rows.length, 2);
  assert.equal(group.seats, base.jumlah * 2);
});

test('snapshot preserves rows and seats', () => {
  const groups = [...groupFormasi(rows).groups.values()];
  assert.deepEqual(groups.flatMap((g) => g.rows).map((v) => v.id).sort(), rows.map((v) => v.id).sort());
  assert.equal(groups.reduce((n, g) => n + g.rows.length, 0), rows.length);
  assert.equal(groups.reduce((n, g) => n + g.seats, 0), rows.reduce((n, v) => n + v.jumlah, 0));
});

test('normalization and same-location placements retain distinct rows', () => {
  const first = { ...base, id: 'first', instansi: ' Ａ ', jabatan: ' Engineer ', jabatanKode: ' 01 ', lokasi: ['Jakarta'], pendidikan: ['S1'], jenis: 'UMUM' };
  const second = { ...first, id: 'second', instansi: 'a', jabatan: 'ENGINEER', jabatanKode: '01', pendidikan: ['S2'], jenis: 'KHUSUS' };
  const result = groupFormasi([first, second]);
  const group = [...result.groups.values()][0];
  assert.equal(result.groups.size, 1);
  assert.deepEqual(group.rows, [first, second]);
  assert.equal(group.seats, first.jumlah + second.jumlah);
  assert.equal(filterPlacements(group.rows, 'S2').length, 1);
  assert.equal(group.seats, first.jumlah + second.jumlah);
  assert.equal([...groupFormasi([]).groups.values()].reduce((n, g) => n + g.seats, 0), 0);
});

test('selection caps, toggles and handles malformed storage', () => {
  let ids: string[] = [];
  for (const id of ['a', 'b', 'c', 'd']) ids = toggleSelection(ids, id);
  assert.deepEqual(ids, ['a', 'b', 'c']);
  ids = toggleSelection(ids, 'b');
  assert.deepEqual(ids, ['a', 'c']);
  assert.deepEqual(restoreSelection('{'), []);
  assert.deepEqual(restoreSelection('["a","a",3,"b","c","d"]'), ['a', 'b', 'c']);
  for (const raw of ['null', '{}', '"a"', '42', '[null,{},[],"",false]']) assert.deepEqual(restoreSelection(raw), []);
  assert.deepEqual(readSelection(() => { throw new Error('blocked'); }), []);
  assert.deepEqual(readSelection(() => '["a","stale","b"]'), ['a', 'stale', 'b']);
  assert.deepEqual(availableSelection(['a', 'stale', 'b'], new Set(['a', 'b'])), ['a', 'b']);
  assert.deepEqual(availableSelection(['a'], new Set()), []);
});

test('group summary uses unique placements and preserves unknown salary', () => {
  const a = { ...base, id: 'summary-a', jumlah: 2, pendidikan: ['S1', 'S2'], jenis: 'UMUM', gajiMin: 100, gajiMax: 200, usiaMin: 18, usiaMax: 30 };
  const b = { ...a, id: 'summary-b', jumlah: 3, pendidikan: ['S2', 'S3'], jenis: 'KHUSUS', gajiMin: 80, gajiMax: 300, usiaMin: 20, usiaMax: 35 };
  const c = { ...a, id: 'summary-c', jumlah: 4, gajiMin: null, gajiMax: 400 };
  const summary = summarizeGroup([...groupFormasi([a, b, c, a]).groups.values()][0]);
  assert.equal(summary.seats, 9);
  assert.equal(summary.placements, 3);
  assert.deepEqual(summary.pendidikan, ['S1', 'S2', 'S3']);
  assert.deepEqual(summary.jenis, ['UMUM', 'KHUSUS']);
  assert.deepEqual([summary.gajiMin, summary.gajiMax, summary.gajiUnknown], [80, 300, 1]);
  assert.deepEqual([summary.usiaMin, summary.usiaMax], [18, 35]);
  const unknown = summarizeGroup([...groupFormasi([{ ...a, gajiMin: null, gajiMax: null }, c]).groups.values()][0]);
  assert.deepEqual([unknown.gajiMin, unknown.gajiMax, unknown.gajiUnknown], [null, null, 2]);
});

test('collision group keys remain independent in selection', () => {
  const keys = [base, { ...base, id: 'other', jabatan: base.jabatan + ' OTHER' }, { ...base, id: 'third', jabatan: base.jabatan + ' THIRD' }, { ...base, id: 'fourth', jabatan: base.jabatan + ' FOURTH' }].map(groupKey);
  assert.equal(new Set(keys).size, 4);
  let selected = toggleSelection([], keys[0]);
  assert.equal(selected.includes(keys[1]), false);
  for (const key of keys.slice(1)) selected = toggleSelection(selected, key);
  assert.deepEqual(selected, keys.slice(0, 3));
  assert.deepEqual(toggleSelection(selected, keys[1]), [keys[0], keys[2]]);
  assert.deepEqual(availableSelection(selected, new Set([keys[0], keys[2]])), [keys[0], keys[2]]);
  assert.deepEqual(restoreSelection(JSON.stringify([keys[0], keys[0], keys[1]])), keys.slice(0, 2));
});
