import test from 'node:test';
import assert from 'node:assert/strict';
import { applicantRatio, statusCounts, statusFor, statusMap, statusOf, type StatusInfo } from '../lib/status.ts';
import { parseUrlState, serializeUrlState, EMPTY } from '../lib/urlstate.ts';
import crosswalk from '../data/crosswalk-2024.json' with { type: 'json' };

test('statusOf bands', () => {
  assert.equal(statusOf(0), 'kosong');
  assert.equal(statusOf(0.5), 'sepi');
  assert.equal(statusOf(1), 'longgar');
  assert.equal(statusOf(2.99), 'longgar');
  assert.equal(statusOf(3), 'ketat');
});

test('applicantRatio needs both counts and positive seats', () => {
  assert.equal(applicantRatio({ counts: { formasi: 10 } }), null);
  assert.equal(applicantRatio({ counts: { peserta_skd: 5 } }), null);
  assert.equal(applicantRatio({ counts: { peserta_skd: 5, formasi: 0 } }), null);
  assert.deepEqual(applicantRatio({ counts: { peserta_skd: 20, formasi: 10 } }), { ratio: 2, peserta: 20, formasi: 10 });
});

test('status exists only for exact crosswalk ids', () => {
  assert.equal(statusFor('not-in-crosswalk'), null);
  for (const id of Object.keys(crosswalk.map)) {
    const s = statusFor(id);
    assert.ok(s, id);
    assert.equal(s.status, 'ketat');
    assert.ok(s.ratio >= 3);
  }
  assert.equal(statusMap().size, Object.keys(crosswalk.map).length);
});

test('statusCounts only counts known ids present in the feed', () => {
  const map = new Map<string, StatusInfo>([
    ['a', { status: 'sepi', ratio: 0.5, peserta: 1, formasi: 2, groupId: 'g' }],
    ['b', { status: 'ketat', ratio: 5, peserta: 5, formasi: 1, groupId: 'g' }],
  ]);
  assert.deepEqual(statusCounts(['a', 'z'], map), { kosong: 0, sepi: 1, longgar: 0, ketat: 0 });
});

test('status url param is validated and round trips', () => {
  assert.equal(parseUrlState(new URLSearchParams('status=ketat')).status, 'ketat');
  assert.equal(parseUrlState(new URLSearchParams('status=bad')).status, null);
  assert.equal(serializeUrlState({ ...EMPTY, status: 'sepi' }), 'status=sepi');
});
