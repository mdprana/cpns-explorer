import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseUrlState, serializeUrlState, isEmptyState, activeFilterCount, EMPTY, PAGE_SIZE, PAGE_SIZES, SORT_LABEL,
} from '../lib/urlstate.ts';

const known = {
  instansi: new Set(['Kementerian Keuangan', 'Mahkamah Agung RI']),
  jenis: new Set(['UMUM', 'KHUSUS']),
};

test('parses a full query', () => {
  const s = parseUrlState(
    new URLSearchParams('q=INFORMATIKA&level=S-1&instansi=Kementerian%20Keuangan&jabatan=analis&lokasi=BALI&jenis=UMUM&age=35&page=3'),
    known,
  );
  assert.equal(s.q, 'INFORMATIKA');
  assert.equal(s.level, 'S-1');
  assert.equal(s.instansi, 'Kementerian Keuangan');
  assert.equal(s.jabatan, 'analis');
  assert.equal(s.lokasi, 'BALI');
  assert.equal(s.jenis, 'UMUM');
  assert.equal(s.age, 35);
  assert.equal(s.page, 3);
});

test('unknown level is dropped', () => {
  const s = parseUrlState(new URLSearchParams('level=S-9&q=AKUNTANSI'), known);
  assert.equal(s.level, null);
  assert.equal(s.q, 'AKUNTANSI');
});

test('unknown instansi and jenis are dropped', () => {
  const s = parseUrlState(new URLSearchParams('instansi=Bad&jenis=Bad&q=X'), known);
  assert.equal(s.instansi, '');
  assert.equal(s.jenis, '');
});

test('out-of-range age is dropped', () => {
  assert.equal(parseUrlState(new URLSearchParams('age=10'), known).age, null);
  assert.equal(parseUrlState(new URLSearchParams('age=71'), known).age, null);
  assert.equal(parseUrlState(new URLSearchParams('age=abc'), known).age, null);
  assert.equal(parseUrlState(new URLSearchParams('age=35'), known).age, 35);
});

test('page below 1 falls back to 1', () => {
  assert.equal(parseUrlState(new URLSearchParams('page=0'), known).page, 1);
  assert.equal(parseUrlState(new URLSearchParams('page=-2'), known).page, 1);
  assert.equal(parseUrlState(new URLSearchParams('page=x'), known).page, 1);
});

test('text is capped at 80 chars', () => {
  const s = parseUrlState(new URLSearchParams(`q=${'a'.repeat(200)}`), known);
  assert.equal(s.q.length, 80);
});

test('serialize omits empty values', () => {
  assert.equal(serializeUrlState(EMPTY), '');
  const qs = serializeUrlState({ ...EMPTY, q: 'AKUNTANSI', level: 'S-1', age: 30, page: 2 });
  assert.equal(qs, 'q=AKUNTANSI&level=S-1&age=30&page=2');
});

test('round trip keeps known values', () => {
  const s = parseUrlState(new URLSearchParams('q=X&level=D-III&instansi=Mahkamah%20Agung%20RI&jenis=UMUM&age=40&page=2'), known);
  const back = parseUrlState(new URLSearchParams(serializeUrlState(s)), known);
  assert.deepEqual(back, s);
});

test('empty state detection', () => {
  assert.equal(isEmptyState(EMPTY), true);
  assert.equal(isEmptyState({ ...EMPTY, q: 'X' }), false);
  assert.equal(isEmptyState({ ...EMPTY, page: 2 }), false);
});

test('page size is 50', () => {
  assert.equal(PAGE_SIZE, 50);
});

test('sort defaults to kursi and only known sorts are accepted', () => {
  assert.equal(parseUrlState(new URLSearchParams(''), known).sort, 'kursi');
  assert.equal(parseUrlState(new URLSearchParams('sort=jabatan'), known).sort, 'jabatan');
  assert.equal(parseUrlState(new URLSearchParams('sort=bogus'), known).sort, 'kursi');
  assert.equal(SORT_LABEL.kursi, 'Kursi terbanyak');
  assert.equal(SORT_LABEL.jabatan, 'Jabatan A-Z');
});

test('page size only accepts the offered sizes', () => {
  assert.equal(parseUrlState(new URLSearchParams(''), known).size, 50);
  for (const n of PAGE_SIZES) {
    assert.equal(parseUrlState(new URLSearchParams(`size=${n}`), known).size, n);
  }
  assert.equal(parseUrlState(new URLSearchParams('size=7'), known).size, 50);
  assert.equal(parseUrlState(new URLSearchParams('size=abc'), known).size, 50);
});

test('sort and size round trip and are omitted when default', () => {
  assert.equal(serializeUrlState({ ...EMPTY, sort: 'jabatan', size: 10 }), 'sort=jabatan&size=10');
  assert.equal(serializeUrlState({ ...EMPTY, sort: 'kursi', size: 50 }), '');
  const s = parseUrlState(new URLSearchParams('sort=jabatan&size=100&page=4'), known);
  assert.deepEqual(parseUrlState(new URLSearchParams(serializeUrlState(s)), known), s);
});

test('active filter count ignores free-text query, paging, and sorting', () => {
  assert.equal(activeFilterCount(EMPTY), 0);
  assert.equal(activeFilterCount({ ...EMPTY, q: 'X' }), 0);
  assert.equal(activeFilterCount({ ...EMPTY, q: 'X', level: 'S-1', instansi: 'A', status: 'ketat' }), 3);
  assert.equal(activeFilterCount({ ...EMPTY, page: 5, sort: 'jabatan', size: 10 }), 0);
});
