import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { leaks } from '../lib/stats.ts';

const history = JSON.parse(readFileSync(new URL('../data/history-2024.json', import.meta.url), 'utf8'));
const crosswalk = JSON.parse(readFileSync(new URL('../data/crosswalk-2024.json', import.meta.url), 'utf8'));

test('recursive privacy scan of history + crosswalk is clean', () => {
  assert.deepEqual(leaks(history), []);
  assert.deepEqual(leaks(crosswalk), []);
});

test('crosswalk targets exist', () => {
  const ids = new Set((history.groups as { id: string }[]).map((g) => g.id));
  for (const v of Object.values(crosswalk.map as Record<string, string>)) assert.ok(ids.has(v), v);
});

test('mutated n<3 leak is detected (negative control)', () => {
  const mutant = JSON.parse(JSON.stringify(history)) as { groups: { scores: Record<string, Record<string, unknown>> }[] };
  const g = mutant.groups.find((x) => Object.values(x.scores).some((s) => s.n === 2)) ?? mutant.groups[0];
  g.scores.injected = { n: 2, missing: 0, min: 249, max: 249, mean: 249 };
  const found = leaks(mutant);
  assert.ok(found.length > 0);
  assert.ok(found.some((f) => /n=2/.test(f)));
});

test('mutated banned key / 17-digit id detected', () => {
  assert.ok(leaks({ n: 5, mean: 1, nama_peserta: 'x' }).length);
  assert.ok(leaks({ n: 5, mean: 1, deep: ['24001234567890123'] }).length);
});

test('negative control: 16-digit NIK in free text is detected', () => {
  const found = leaks({ n: 5, mean: 1, catatan: 'NIK 1234567890123456' });
  assert.ok(found.some((f) => f.includes('16/17-digit id')), found.join('; '));
});

test('negative control: Indonesian phone under no_hp is detected', () => {
  const found = leaks({ n: 5, mean: 1, no_hp: '081234567890' });
  assert.ok(found.length > 0, 'no_hp must be flagged');
});

test('negative control: email value is detected', () => {
  const found = leaks({ n: 5, mean: 1, email: 'a@b.co' });
  assert.ok(found.some((f) => f.includes('email')), found.join('; '));
});

test('negative control: street address under alamat is detected', () => {
  const found = leaks({ n: 5, mean: 1, alamat: 'Jl. Merdeka 1' });
  assert.ok(found.length > 0, 'alamat must be flagged');
});
