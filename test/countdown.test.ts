import test from 'node:test';
import assert from 'node:assert/strict';
import { CLOSE_LABEL, countdownText, daysLeft } from '../lib/countdown.ts';

const at = (iso: string) => Date.parse(iso);

test('close label matches the cited date', () => {
  assert.equal(CLOSE_LABEL, '21 Desember 2026');
});

test('daysLeft counts calendar days in Jakarta time', () => {
  assert.equal(daysLeft(at('2026-11-30T06:13:00Z')), 21);
  assert.equal(daysLeft(at('2026-12-01T00:00:00+07:00')), 20);
  assert.equal(daysLeft(at('2026-12-20T23:59:00+07:00')), 1);
  assert.equal(daysLeft(at('2026-12-21T00:00:00+07:00')), 0);
  assert.equal(daysLeft(at('2026-12-21T23:59:00+07:00')), 0);
  assert.equal(daysLeft(at('2026-12-22T00:00:00+07:00')), -1);
});

test('day rolls over at Jakarta midnight, not UTC midnight', () => {
  assert.equal(daysLeft(at('2026-12-19T17:00:00Z')), 1);
  assert.equal(daysLeft(at('2026-12-19T16:59:00Z')), 2);
});

test('countdownText wording', () => {
  assert.equal(countdownText(21), 'Pendaftaran CPNS 2026 ditutup 21 Desember 2026, 21 hari lagi');
  assert.equal(countdownText(0), 'Pendaftaran CPNS 2026 ditutup 21 Desember 2026, hari ini');
  assert.equal(countdownText(-3), 'Pendaftaran CPNS 2026 ditutup pada 21 Desember 2026');
  assert.equal(countdownText(null), 'Pendaftaran CPNS 2026 ditutup 21 Desember 2026');
});
