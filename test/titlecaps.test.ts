import test from 'node:test';
import assert from 'node:assert/strict';
import { titleCaps } from '../lib/format.ts';

test('titleCaps converts ALL-CAPS, keeps acronyms and roman numerals', () => {
  assert.equal(titleCaps('PENELAAH TEKNIS KEBIJAKAN'), 'Penelaah Teknis Kebijakan');
  assert.equal(titleCaps('PENGELOLA DATA DAN INFORMASI PSTI'), 'Pengelola Data dan Informasi PSTI');
  assert.equal(titleCaps('PENATA LAYANAN OPERASIONAL TNI RI D-IV'), 'Penata Layanan Operasional TNI RI D-IV');
  assert.equal(titleCaps('PERUNDANG-UNDANGAN KELAS III'), 'Perundang-Undangan Kelas III');
});

test('titleCaps leaves mixed case untouched', () => {
  assert.equal(titleCaps('Analis Kebijakan Ahli Pertama'), 'Analis Kebijakan Ahli Pertama');
  assert.equal(titleCaps('123'), '123');
});
