import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

// Runs scripts/pdf_parse/dikdas.py on word tuples of the last two table pages (rows 1146-1165).
const run = () => JSON.parse(execFileSync('python3', ['scripts/pdf_parse/dikdas.py', '--fixture', 'test/fixtures/pdf-dikdas-p154-155.json'], { encoding: 'utf8' }));

test('Dikdas parser: word-geometry rows, multi-line pendidikan and unit, jenis split', () => {
  const { rows, total } = run();
  assert.equal(rows.length, 22);
  assert.equal(total, 31);
  assert.equal(rows.reduce((s: number, r: { jumlah: number }) => s + r.jumlah, 0), total);
  const byId = (id: string) => rows.find((r: { id: string }) => r.id === id);
  const pen = byId('pdf-dikdas-11600');
  assert.equal(pen.jabatan, 'PENELAAH TEKNIS KEBIJAKAN');
  assert.equal(pen.pendidikan.length, 15); // 12 wrapped lines
  assert.equal(pen.pendidikan.at(-1), 'S-1 TEKNOLOGI PENDIDIKAN');
  assert.deepEqual(pen.lokasi, ['Kementerian Pendidikan Dasar dan Menengah', 'Sekretariat Jenderal', 'Pusat Pengembangan Prestasi dan Pembinaan Karakter']);
  assert.equal(byId('pdf-dikdas-11620').jumlah, 6);
  const dis = byId('pdf-dikdas-11621');
  assert.equal(dis.jenis, 'PENYANDANG DISABILITAS');
  assert.equal(dis.jumlah, 1);
  assert.ok(dis.pendidikan.includes('D-III STATISTIKA')); // 'D-\nIII' wrap rejoined
  assert.deepEqual(dis.jenjang, ['Diploma III/Sarjana Muda']);
});
