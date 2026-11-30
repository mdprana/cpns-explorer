import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { decodeFeed, type WireFeed } from '../lib/wire.ts';
import { GROUPS, lookupHistory, isSuppressed, vacancyMatchesGroup, groupById } from '../lib/history.ts';
import { compareSkd, thresholds, parseScores, WORDING } from '../lib/score.ts';

const { rows } = decodeFeed(JSON.parse(readFileSync(new URL('../data/snapshot.json', import.meta.url), 'utf8')) as WireFeed);
const djbc = rows.find((r) => r.id === '470dd802-2af2-46c3-b037-00627e98d58d')!;
const djbc2 = rows.find((r) => r.id === 'e920d6f9-d30b-4f8e-96f6-e07f51c48254')!;

test('crosswalk hit exact', () => {
  assert.equal(lookupHistory(djbc.id)?.id, 'H1-b38');
  assert.equal(lookupHistory(djbc2.id)?.id, 'H1-b22');
  assert.ok(vacancyMatchesGroup(djbc, groupById('H1-b38')!));
});

test('crosswalk miss -> none', () => {
  assert.equal(lookupHistory('00000000-0000-0000-0000-000000000000'), null);
  assert.equal(lookupHistory('__proto__'), null);
});

test('ambiguous/unknown target -> none', () => {
  assert.equal(lookupHistory(djbc.id, { [djbc.id]: 'H1-nope' }), null);
  assert.equal(lookupHistory(djbc.id, {}), null);
});

test('MA renamed unit is not mapped', () => {
  const ma = rows.find((r) => r.instansi === 'Mahkamah Agung RI');
  assert.ok(ma);
  assert.equal(lookupHistory(ma.id), null);
});

test('suppressed values are never compared', () => {
  const g = { ...groupById('H1-b22')!, scores: { skd_total: { n: 2, missing: 0, suppressed: true } }, selected_min: { skd_total_lowest_pl: { n: 2, suppressed: true } } };
  assert.equal(isSuppressed(g.scores.skd_total), true);
  assert.deepEqual(compareSkd(300, g), []);
  const g2 = groupById('H1-b22')!;
  const cmp = compareSkd(300, g2);
  assert.equal(cmp.length, 2);
  for (const c of cmp) assert.doesNotMatch(c.text, /%|persentil|percentile|aman/);
});

test('score bounds/non-integer/NaN/Infinity', () => {
  assert.equal(parseScores({ twk: 150, tiu: 175, tkp: 225 }).ok, true);
  assert.equal(parseScores({ twk: 151, tiu: 0, tkp: 0 }).ok, false);
  assert.equal(parseScores({ twk: 0, tiu: 176, tkp: 0 }).ok, false);
  assert.equal(parseScores({ twk: 0, tiu: 0, tkp: 226 }).ok, false);
  assert.equal(parseScores({ twk: -1, tiu: 0, tkp: 0 }).ok, false);
  assert.equal(parseScores({ twk: 99.5, tiu: 0, tkp: 0 }).ok, false);
  assert.equal(parseScores({ twk: NaN, tiu: 0, tkp: 0 }).ok, false);
  assert.equal(parseScores({ twk: Infinity, tiu: 0, tkp: 0 }).ok, false);
  assert.equal(parseScores({ twk: '100', tiu: '100', tkp: '100' }).ok, true);
});

test('UMUM-only thresholds 65/80/166 and equality wording', () => {
  const s = { twk: 65, tiu: 80, tkp: 166 };
  const umum = thresholds('UMUM', s);
  assert.equal(umum.applicable, true);
  if (umum.applicable) {
    assert.deepEqual(umum.parts.map((p) => [p.part, p.ref, p.verdict]), [
      ['twk', 65, 'equal'], ['tiu', 80, 'equal'], ['tkp', 166, 'equal'],
    ]);
  }
  const other = thresholds('LULUSAN TERBAIK', s);
  assert.equal(other.applicable, false);
  assert.equal(WORDING.equal, 'sama dengan');
  assert.doesNotMatch(JSON.stringify([compareSkd(326, groupById('H1-b38')!)]), /percent|%|aman/);
});

test('privacy: committed history aggregates leak-free', () => {
  const published = GROUPS.filter((g) => Object.values(g.scores).some((s) => s.n >= 3 && 'mean' in s));
  assert.ok(published.length > 0);
  for (const g of GROUPS) {
    for (const s of Object.values(g.scores)) if (s.n < 3) assert.ok('suppressed' in s, g.id);
  }
});
