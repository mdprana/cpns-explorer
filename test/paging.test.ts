import test from 'node:test';
import assert from 'node:assert/strict';
import { pageWindow } from '../lib/paging.ts';

test('pageWindow keeps compact window around current page', () => {
  assert.deepEqual(pageWindow(1, 1), { start: 1, end: 1, pages: [1] });
  assert.deepEqual(pageWindow(1, 10), { start: 1, end: 3, pages: [1, 2, 3] });
  assert.deepEqual(pageWindow(5, 10), { start: 3, end: 7, pages: [3, 4, 5, 6, 7] });
  assert.deepEqual(pageWindow(10, 10), { start: 8, end: 10, pages: [8, 9, 10] });
});

test('pageWindow clamps out-of-range page and total', () => {
  assert.deepEqual(pageWindow(0, 0), { start: 1, end: 1, pages: [1] });
  assert.deepEqual(pageWindow(99, 4), { start: 2, end: 4, pages: [2, 3, 4] });
});
