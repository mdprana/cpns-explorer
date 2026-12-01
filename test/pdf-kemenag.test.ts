import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

// Runs scripts/pdf_parse/kemenag.py on find_tables() cells of PDF pages 2-3 (rows 13-41).
const run = () => JSON.parse(execFileSync('python3', ['scripts/pdf_parse/kemenag.py', '--fixture', 'test/fixtures/pdf-kemenag-p2-3.json'], { encoding: 'utf8' }));

test('Kemenag parser: repeated header skipped, jenis split, unit hierarchy', () => {
  const { rows, total } = run();
  assert.equal(rows.length, 29);
  assert.equal(rows.reduce((s: number, r: { jumlah: number }) => s + r.jumlah, 0), total);
  assert.equal(rows[0].id, 'pdf-kemenag-00130');
  assert.equal(rows[0].jabatan, 'DOSEN LEKTOR');
  assert.deepEqual(rows[0].pendidikan, ['S-3 ILMU KOMUNIKASI']);
  assert.deepEqual(rows[0].jenjang, ['S-3/Doktor']);
  const dis = rows.find((r: { id: string }) => r.id === 'pdf-kemenag-00261');
  assert.equal(dis.jenis, 'PENYANDANG DISABILITAS');
  assert.equal(dis.jumlah, 2);
  assert.deepEqual(dis.lokasi, ['Kementerian Agama', 'UIN ABDUL MUTHALIB SANGADJI AMBON',
    'FAKULTAS TARBIYAH DAN ILMU KEGURUAN', 'JURUSAN FAKULTAS TARBIYAH DAN ILMU KEGURUAN']);
  assert.equal(dis.gajiMin, null);
});
