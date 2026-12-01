import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

// Runs scripts/pdf_parse/bin.py on a word-slice of PDF pages 4-5 (rows 11-23).
const run = () => JSON.parse(execFileSync('python3', ['scripts/pdf_parse/bin.py', '--fixture', 'test/fixtures/pdf-bin-p4-5.json'], { encoding: 'utf8' }));

test('BIN parser: rows 11-23, wrapped cells, merged unit cells, OCR repair', () => {
  const { rows, total } = run();
  assert.equal(rows.length, 13);
  assert.deepEqual(rows.map((r: { id: string }) => r.id).slice(0, 2), ['pdf-bin-00011', 'pdf-bin-00012']);
  assert.equal(rows.reduce((s: number, r: { jumlah: number }) => s + r.jumlah, 0), total);
  const r11 = rows[0];
  assert.equal(r11.jabatan, 'PENELAAH TEKNIS INTELIJEN');
  assert.deepEqual(r11.lokasi, ['Badan Intelijen Negara',
    'SUBBAGIAN TATA USAHA SUMBER DAYA MANUSIA. BAGIAN TATA USAHA SUMBER DAYA MANUSIA DAN PENEGAKAN DISIPLIN, BIRO SUMBER DAYA MANUSIA, SEKRETARIAT UTAMA']);
  assert.deepEqual(r11.pendidikan, ['S-1 HUKUM']);
  assert.deepEqual(r11.jenjang, ['S-1/Sarjana']);
  assert.equal(r11.jenis, 'UMUM');
  assert.equal(r11.usiaMin, null);
  assert.equal(r11.gajiMin, null);
  // rows 21-23 have a blank UNIT cell: inherited from row 20
  assert.deepEqual(rows[12].lokasi, rows[9].lokasi);
  assert.ok(rows[10].pendidikan.includes('D-IV ADMINISTRASI PEMBANGUNAN NEGARA'));
  assert.deepEqual(rows[12].syarat, [{ text: 'LAKI-LAKI/PEREMPUAN', mandatory: true }]);
});
