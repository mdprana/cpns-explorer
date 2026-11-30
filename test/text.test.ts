import test from 'node:test';
import assert from 'node:assert/strict';
import { stripTags, splitTokens, normalizeKey, levelOf, applyLevelAlias, levelGroup, sameLevel } from '../lib/text.ts';

test('tags stripped, CRLF becomes LF', () => {
  assert.equal(stripTags('<b>x</b><script>alert(1)</script>'), 'xalert(1)');
  assert.equal(stripTags('a\r\nb'), 'a\nb');
});

test('tokens split exactly on pipe with spaces, trim, uppercase option', () => {
  assert.deepEqual(splitTokens(' S-1 X | D-III Y '), ['S-1 X', 'D-III Y']);
  assert.deepEqual(splitTokens(' s-1 x ', true), ['S-1 X']);
});

test('level aliases and prefix detection', () => {
  assert.equal(applyLevelAlias(normalizeKey('s1 informatika')), 'S-1 INFORMATIKA');
  assert.equal(applyLevelAlias(normalizeKey('DIII')), 'D-III');
  assert.equal(levelOf('S-1 INFORMATIKA'), 'S-1');
  assert.equal(levelOf('INFORMATIKA'), null);
  assert.equal(normalizeKey('  Ilmu/Komputer!! '), 'ILMU KOMPUTER');
});

test('level groups dedupe school variants but keep exact values', () => {
  assert.equal(levelGroup('SMA').key, levelGroup('SMK').key);
  assert.equal(levelGroup('SLTA').label, 'SMA/SMK');
  assert.equal(sameLevel('SLTA', 'SMU'), true);
  assert.equal(sameLevel('SPP', 'SUPM'), true);
  assert.equal(sameLevel('S-1', 'D-IV'), false);
  assert.equal(levelGroup('S-1').label, 'S-1');
});
