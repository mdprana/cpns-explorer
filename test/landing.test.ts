import test from 'node:test';
import assert from 'node:assert/strict';
import { commonToken, firstMatched, topBySeats } from '../lib/landing.ts';
import type { StatusInfo } from '../lib/status.ts';
import type { Vacancy } from '../lib/wire.ts';

const v = (id: string, jumlah: number, pendidikan: string[], instansi = 'A'): Vacancy => ({
  id, instansi, jenis: 'UMUM', jabatanKode: id, jabatan: `J${id}`, lokasi: ['X'], jumlah,
  usiaMin: 18, usiaMax: 35, pendidikan, jenjang: [], jobdesc: null, gajiMin: null, gajiMax: null,
  disabilitas: null, butuhStr: false, syarat: [],
});

const rows = [v('1', 5, ['S-1 A', 'S-1 B']), v('2', 9, ['S-1 B']), v('3', 9, ['S-1 B', 'S-1 C'], '0')];

test('topBySeats sorts by seats, then instansi', () => {
  assert.deepEqual(topBySeats(rows, 2).map((r) => r.id), ['3', '2']);
  assert.deepEqual(topBySeats([], 3), []);
});

test('commonToken picks the most frequent token, null when empty', () => {
  assert.equal(commonToken(rows), 'S-1 B');
  assert.equal(commonToken([]), null);
});

test('firstMatched returns the biggest matched vacancy or null', () => {
  const info = { status: 'sepi', ratio: 0.5, peserta: 1, formasi: 2, groupId: 'g' } as StatusInfo;
  const map = new Map([['1', info], ['2', info]]);
  assert.equal(firstMatched(rows, map)?.v.id, '2');
  assert.equal(firstMatched(rows, new Map()), null);
});

import { penempatan } from '../lib/landing.ts';

test('penempatan drops the instansi and units that only extend another unit', () => {
  assert.equal(
    penempatan({ instansi: 'Badan Gizi Nasional', lokasi: ['Badan Gizi Nasional', 'KPPG Kelas II Kendal', 'Subbagian Tata Usaha KPPG Kelas II Kendal'] }),
    'KPPG Kelas II Kendal',
  );
  assert.equal(
    penempatan({ instansi: 'Kementerian X', lokasi: ['Kementerian X', 'Ditjen A', 'Balai B Wilayah 1', 'Seksi I'] }),
    'Balai B Wilayah 1, Seksi I',
  );
  assert.equal(penempatan({ instansi: 'Kementerian X', lokasi: ['Kementerian X'] }), '');
});

import { topDistinct } from '../lib/landing.ts';

test('topDistinct takes one row per instansi, then tops up', () => {
  const r = [v('1', 9, [], 'A'), v('2', 8, [], 'A'), v('3', 5, [], 'B'), v('4', 1, [], 'C')];
  assert.deepEqual(topDistinct(r, 3).map((x) => x.id), ['1', '3', '4']);
  assert.deepEqual(topDistinct(r, 4).map((x) => x.id), ['1', '3', '4', '2']);
});

test('penempatan strips an embedded instansi name, dedupes case-insensitively, normalizes casing', () => {
  assert.equal(penempatan({ instansi: 'Mahkamah Agung RI', lokasi: ['PTP - MAHKAMAH AGUNG RI'] }), 'PTP');
  assert.equal(penempatan({ instansi: 'X', lokasi: ['KANTOR WILAYAH A', 'Kantor Wilayah A'] }), 'Kantor Wilayah A');
  assert.equal(penempatan({ instansi: 'Kejaksaan Republik Indonesia', lokasi: ['Kejaksaan Agung Jakarta'] }), 'Kejaksaan Agung Jakarta');
});
