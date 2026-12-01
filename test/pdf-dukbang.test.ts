import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

// Runs scripts/pdf_parse/dukbang.py on Lampiran II rows No 1-2 joined with Lampiran I pages 1-2.
const run = () => JSON.parse(execFileSync('python3', ['scripts/pdf_parse/dukbang.py', '--fixture', 'test/fixtures/pdf-dukbang-p1-2.json'], { encoding: 'utf8' }));

test('Dukbang parser: L2 counts x L1 pendidikan join, cross-page pendidikan, Cum Laude jenis', () => {
  const { rows, total } = run();
  assert.equal(rows.length, 18);
  assert.equal(total, 110);
  assert.equal(rows.reduce((s: number, r: { jumlah: number }) => s + r.jumlah, 0), total);
  const pusat = rows[0];
  assert.deepEqual(pusat.lokasi, ['Kementerian Kependudukan dan Pembangunan Keluarga/BKKBN']);
  assert.deepEqual(pusat.pendidikan, ['S-1 MANAJEMEN', 'S-1 PSIKOLOGI', 'S-1 PENDIDIKAN ILMU SOSIAL']);
  const cum = rows.find((r: { jabatan: string; jenis: string }) => r.jabatan === 'Penyuluh Keluarga Berencana Ahli Pertama' && r.jenis === 'LULUSAN TERBAIK');
  assert.equal(cum.jumlah, 4);
  assert.equal(cum.lokasi[1], 'Perwakilan Badan Kependudukan dan Keluarga Berencana Nasional Provinsi Aceh');
  assert.ok(cum.pendidikan.includes('D-IV ILMU KELUARGA')); // 'D-\nIV' wrap, list continues on next page
  assert.deepEqual(cum.jenjang, ['Diploma IV', 'S-1/Sarjana']);
});
