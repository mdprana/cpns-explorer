import assert from 'node:assert/strict';
import test from 'node:test';
import { skbFor, skbStatusLabel, skbTypeOptions } from '../app/skb.ts';
import { INSTANSI_LOGO } from '../lib/instansi-logo.ts';

test('skbFor: known instansi, KKP common subset, unknown fallback', () => {
  const kkp = skbFor('Kementerian Kelautan dan Perikanan');
  assert.deepEqual(kkp.types, ['SKB CAT', 'Psikotes']);
  assert.equal(kkp.status, 'belum-resmi');
  assert.equal(skbFor('Badan Pemeriksa Keuangan').status, 'belum-resmi');
  const none = skbFor('Instansi Tidak Ada');
  assert.deepEqual(none, { types: [], status: 'belum-ada', source: '' });
  assert.equal(skbStatusLabel(kkp.status), 'Info SKB belum resmi');
  assert.equal(skbStatusLabel(none.status), 'Info SKB belum ada');
  assert.ok(skbTypeOptions().includes('SKB CAT'));
});

test('third-party announcement citations remain unofficial until independently verified', () => {
  const names = [
    'Badan Pemeriksa Keuangan',
    'Badan Pengawasan Keuangan dan Pembangunan',
    'Badan Siber dan Sandi Negara',
    'Kejaksaan Republik Indonesia',
    'Kementerian Hukum',
    'Kepolisian Negara',
  ];
  for (const name of names) {
    const info = skbFor(name);
    assert.equal(info.status, 'belum-resmi', name);
    assert.ok(info.source.startsWith('Rujukan pihak ketiga, belum diverifikasi: '), name);
  }
});

test('every instansi with a logo has a SKB entry or explicit fallback', () => {
  for (const name of Object.keys(INSTANSI_LOGO)) assert.ok(['resmi', 'belum-resmi', 'belum-ada'].includes(skbFor(name).status));
});
