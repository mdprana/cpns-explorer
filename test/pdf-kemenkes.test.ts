import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

// Runs scripts/pdf_parse/kemenkes.py on page 0 (section A) and page 472 (section B).
const run = () => JSON.parse(execFileSync('python3', ['scripts/pdf_parse/kemenkes.py', '--fixture', 'test/fixtures/pdf-kemenkes-p0-472.json'], { encoding: 'utf8' }));

test('Kemenkes parser: two sections, offset ids, no jenis, wrapped rows, |-separated pendidikan', () => {
  const { rows, total } = run();
  assert.equal(rows.length, 32);
  assert.equal(total, 61);
  assert.equal(rows.reduce((s: number, r: { jumlah: number }) => s + r.jumlah, 0), total);
  const a1 = rows[0];
  assert.equal(a1.id, 'pdf-kemenkes-00010');
  assert.equal(a1.jabatan, 'DOKTER AHLI MUDA - DOKTER SUB SPESIALIS ANAK-ENDOKRINOLOGI');
  assert.deepEqual(a1.pendidikan, ['SUBSPESIALIS ILMU KESEHATAN ANAK - ENDOKRINOLOGI']);
  assert.deepEqual(a1.jenjang, ['Profesi']);
  const b1 = rows[16];
  assert.equal(b1.id, 'pdf-kemenkes-100010');
  assert.equal(b1.jabatan, 'APOTEKER AHLI PERTAMA');
  assert.equal(b1.jumlah, 3);
  const b3 = rows[18];
  assert.equal(b3.jabatan, 'ASISTEN PENATA ANESTESI TERAMPIL');
  assert.equal(b3.pendidikan.length, 4);
  assert.ok(b3.pendidikan.some((p: string) => p.includes('KONSENTRASI ANESTESI')));
  assert.deepEqual(b3.jenjang, ['Diploma III/Sarjana Muda']);
  assert.equal(rows[25].jenis, null); // no jenis in this PDF
});