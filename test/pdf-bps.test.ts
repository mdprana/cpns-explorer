import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

// Runs scripts/pdf_parse/bps.py on find_tables() cells of PDF pages -10-/-11- (rows 1-6).
const run = () => JSON.parse(execFileSync('python3', ['scripts/pdf_parse/bps.py', '--fixture', 'test/fixtures/pdf-bps-p1-2.json'], { encoding: 'utf8' }));

test('BPS parser: header/total rows skipped, page-break wrap merged, unit split', () => {
  const { rows, total } = run();
  assert.deepEqual(rows.map((r: { id: string }) => r.id), [10, 20, 30, 40, 50, 60].map((n) => `pdf-bps-000${n}`));
  assert.equal(rows.reduce((s: number, r: { jumlah: number }) => s + r.jumlah, 0), total);
  const r3 = rows[2]; // starts on page -10-, education list continues on -11-
  assert.equal(r3.jabatan, 'Pranata Komputer Ahli Pertama');
  assert.equal(r3.jenis, 'UMUM');
  assert.equal(r3.pendidikan.length, 40);
  assert.equal(r3.pendidikan[0], 'D-IV TEKNIK INFORMATIKA');
  assert.deepEqual(r3.pendidikan.slice(-2), ['D-IV TEKNIK SIPIL', 'S-1 TEKNIK SIPIL']);
  assert.ok(r3.pendidikan.includes('D-IV TEKNIK ELEKTRO')); // 'D-\nIV' line break rejoined
  assert.deepEqual(r3.jenjang, ['Diploma IV', 'S-1/Sarjana']);
  assert.deepEqual(r3.lokasi, ['Badan Pusat Statistik', 'Sekretariat Utama', 'Biro Sumber Daya Manusia']);
  assert.equal(r3.usiaMax, null);
});
