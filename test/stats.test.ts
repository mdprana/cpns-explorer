import test from 'node:test';
import assert from 'node:assert/strict';
import { stats, publishable, dedupe, leaks } from '../lib/stats.ts';

test('stats zero/one/even/odd', () => {
  assert.deepEqual(stats([]), { n: 0, missing: 0, mean: null, median: null, min: null, max: null });
  assert.deepEqual(stats([400]), { n: 1, missing: 0, mean: 400, median: 400, min: 400, max: 400 });
  assert.equal(stats([300, 400]).median, 350);
  assert.equal(stats([5, 1, 3]).median, 3);
  assert.deepEqual(stats([2, 2, 2, 8]), { n: 4, missing: 0, mean: 3.5, median: 2, min: 2, max: 8 });
  assert.equal(stats([1, 2])!.mean, 1.5);
  assert.equal(stats([1, 1, 2])!.mean, 1.333);
});

test('stats missing/duplicates', () => {
  assert.equal(stats([1, null, 3]).n, 2);
  assert.equal(stats([1, null, 3]).missing, 1);
  assert.equal(stats([null, undefined]).missing, 2);
  assert.equal(stats([1, NaN, Infinity]).n, 1);
  const rows = [['a', 1, 400], ['a', 1, 400], ['b', 1, 380]];
  const deduped = dedupe(rows, (r) => `${r[0]}:${r[1]}`);
  assert.equal(stats(deduped.map((r) => Number(r[2]))).n, 2);
});

test('suppression K=3', () => {
  assert.deepEqual(publishable(stats([1, 2])), { n: 2, missing: 0, suppressed: true });
  const ok = publishable(stats([1, 2, 3]));
  assert.equal('mean' in ok ? ok.mean : null, 2);
  const empty = publishable(stats([]));
  assert.equal('suppressed' in empty ? empty.suppressed : false, true);
});

test('leak detector catches n<3 shapes', () => {
  assert.ok(leaks({ n: 1, missing: 0, min: 249, max: 249 }).length);
  assert.ok(leaks({ g: { n: 2, value: 367 } }).length);
  assert.ok(leaks({ nama: 'x' }).length);
  assert.ok(leaks(['24001234567890123']).length);
  assert.equal(leaks({ n: 3, mean: 1, min: 1 }).length, 0);
  assert.equal(leaks({ n: 1, missing: 0, suppressed: 'n<3' }).length, 0);
});
