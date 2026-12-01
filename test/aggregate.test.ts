import test from 'node:test';
import assert from 'node:assert/strict';
import { aggregate, displayName, percent } from '../lib/aggregate.ts';
import { decodeFeed, type Vacancy } from '../lib/wire.ts';
import snapshot from '../data/snapshot.json' with { type: 'json' };

const v = (over: Partial<Vacancy>): Vacancy => ({
  id: 'x', instansi: 'A', jenis: 'UMUM', jabatanKode: 'k', jabatan: 'Analis', lokasi: ['L'], jumlah: 1,
  usiaMin: 18, usiaMax: 35, pendidikan: ['S-1 AKUNTANSI'], jenjang: [], jobdesc: null, gajiMin: null,
  gajiMax: null, disabilitas: null, butuhStr: false, syarat: [], ...over,
});

test('aggregate totals and per-instansi ordering', () => {
  const a = aggregate([
    v({ id: '1', instansi: 'A', jumlah: 5 }),
    v({ id: '2', instansi: 'B', jumlah: 10, jabatan: 'Auditor' }),
    v({ id: '3', instansi: 'A', jumlah: 7, jabatan: 'Auditor' }),
  ]);
  assert.equal(a.formasi, 3);
  assert.equal(a.kursi, 22);
  assert.equal(a.instansi, 2);
  assert.equal(a.jabatan, 2);
  assert.deepEqual(a.perInstansi.map((r) => [r.name, r.kursi, r.formasi, r.jabatan]), [['A', 12, 2, 2], ['B', 10, 1, 1]]);
  assert.deepEqual(a.topJabatan.map((r) => [r.name, r.kursi]), [['Auditor', 17], ['Analis', 5]]);
});

test('jabatan with different case merge and get a readable name', () => {
  const a = aggregate([v({ jabatan: 'PENELAAH TEKNIS KEBIJAKAN', jumlah: 2 }), v({ id: '2', jabatan: 'Penelaah Teknis Kebijakan', jumlah: 3 })]);
  assert.equal(a.jabatan, 1);
  assert.equal(a.topJabatan[0].kursi, 5);
  assert.equal(displayName('PENELAAH TEKNIS KEBIJAKAN'), 'Penelaah Teknis Kebijakan');
  assert.equal(displayName('Auditor Ahli Pertama'), 'Auditor Ahli Pertama');
});

test('jenjang counts a vacancy once per level group, seats not double counted per token', () => {
  const a = aggregate([
    v({ jumlah: 4, pendidikan: ['S-1 AKUNTANSI', 'S-1 MANAJEMEN', 'D-IV AKUNTANSI'] }),
    v({ id: '2', jumlah: 3, pendidikan: ['SMA IPA', 'SLTA IPS', 'SMK TKJ'] }),
  ]);
  const by = Object.fromEntries(a.perJenjang.map((r) => [r.key, r]));
  assert.deepEqual([by['S-1'].formasi, by['S-1'].kursi], [1, 4]);
  assert.deepEqual([by['D-IV'].formasi, by['D-IV'].kursi], [1, 4]);
  assert.deepEqual([by['SLTA'].formasi, by['SLTA'].kursi, by['SLTA'].name], [1, 3, 'SMA/SMK']);
});

test('empty input', () => {
  const a = aggregate([]);
  assert.deepEqual([a.formasi, a.kursi, a.instansi, a.jabatan, a.perInstansi.length], [0, 0, 0, 0, 0]);
  assert.equal(percent(1, 0), 0);
  assert.equal(percent(1, 3), 33);
});

test('bundled snapshot aggregate agrees with its own meta', () => {
  const { meta, rows } = decodeFeed(snapshot);
  const a = aggregate(rows, 5);
  assert.equal(a.formasi, meta.cpns_rows);
  assert.equal(a.kursi, meta.seats);
  assert.equal(a.perInstansi.reduce((s, r) => s + r.kursi, 0), meta.seats);
  assert.equal(a.perInstansi.reduce((s, r) => s + r.formasi, 0), meta.cpns_rows);
  assert.equal(a.perJenis.reduce((s, r) => s + r.kursi, 0), meta.seats);
  assert.equal(a.topJabatan.length, 5);
});
