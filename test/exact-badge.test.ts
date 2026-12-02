import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';
import { matchEducation, parseQuery, type Matched } from '../lib/match.ts';
import { levelOf, normalizeKey } from '../lib/text.ts';
import type { Vacancy } from '../lib/wire.ts';

const source = readFileSync(new URL('../app/search-client.tsx', import.meta.url), 'utf8');
const start = source.includes('const levelBody =') ? source.indexOf('const levelBody =') : source.indexOf('function TagRow(');
const component = source.slice(start, source.indexOf('const JURUSAN_BUDGET ='));
const rows = source.match(/<TagRow\s[^>]+\/>/g);
assert.equal(rows?.length, 2);
const compiled = ts.transpileModule(`${component}\nfunction MatchedRows({ group, query }) { return <>${rows!.join('\n')}</>; }`, {
  compilerOptions: { jsx: ts.JsxEmit.React, target: ts.ScriptTarget.ES2020 },
}).outputText;
const { TagRow, MatchedRows } = new Function('React', 'levelOf', 'normalizeKey', `${compiled}\nreturn { TagRow, MatchedRows };`)(React, levelOf, normalizeKey) as {
  TagRow: React.ComponentType<{ label: string; tags: string[]; query: string }>;
  MatchedRows: React.ComponentType<{ group: Matched; query: string }>;
};
const vacancy: Vacancy = {
  id: 'badge-fixture', instansi: 'Fixture', jenis: 'UMUM', jabatanKode: '1', jabatan: 'Fixture',
  lokasi: [], jumlah: 1, usiaMin: 18, usiaMax: 35,
  pendidikan: ['S-1 INFORMATIKA', 'S-1 TEKNIK INFORMATIKA'], jenjang: ['S-1'],
  jobdesc: null, gajiMin: null, gajiMax: null, disabilitas: null, butuhStr: false, syarat: [],
};

for (const query of ['INFORMATIKA', 'S-1 INFORMATIKA']) {
  test(`${query} renders canonical exact before related tags`, () => {
    const parsed = parseQuery(query);
    assert.ok(parsed.ok);
    const group = matchEducation(vacancy, parsed, parsed.level);
    assert.deepEqual(group, { exact: ['S-1 INFORMATIKA'], related: ['S-1 TEKNIK INFORMATIKA'] });
    const html = renderToStaticMarkup(React.createElement(MatchedRows, { group, query }));
    assert.ok(html.includes('title="S-1 INFORMATIKA">S-1 INFORMATIKA</span>'));
    assert.ok(html.includes('title="S-1 TEKNIK INFORMATIKA">S-1 TEKNIK INFORMATIKA</span>'));
    assert.ok(html.indexOf('Cocok:') >= 0 && html.indexOf('Cocok:') < html.indexOf('Mirip:'));
    assert.equal((html.match(/class="vac-tags"/g) ?? []).length, 2);
  });
}

test('no match and zero tags render no empty row; related renders independently', () => {
  const query = 'KEDOKTERAN';
  const group = matchEducation(vacancy, parseQuery(query), null);
  assert.deepEqual(group, { exact: [], related: [] });
  assert.equal(renderToStaticMarkup(React.createElement(MatchedRows, { group, query })), '');
  assert.equal(renderToStaticMarkup(React.createElement(TagRow, { label: 'Cocok:', tags: [], query })), '');
  const html = renderToStaticMarkup(React.createElement(MatchedRows, {
    group: { exact: [], related: ['S-1 TEKNIK INFORMATIKA'] }, query: 'INFORMATIKA',
  }));
  assert.ok(!html.includes('Cocok:'));
  assert.ok(html.includes('Mirip:') && html.includes('>S-1 TEKNIK INFORMATIKA</span>'));
});

test('tag rows keep two canonical tags and count remaining tags', () => {
  const tags = ['S-1 INFORMATIKA', 'D-IV INFORMATIKA', 'S-2 INFORMATIKA', 'S-3 INFORMATIKA'];
  const html = renderToStaticMarkup(React.createElement(TagRow, { label: 'Cocok:', tags, query: 'INFORMATIKA' }));
  assert.ok(html.includes('>S-1 INFORMATIKA</span>'));
  assert.ok(html.includes('>D-IV INFORMATIKA</span>'));
  assert.ok(!html.includes('S-2 INFORMATIKA') && !html.includes('S-3 INFORMATIKA'));
  assert.ok(html.includes('>+2</span>'));
  assert.equal((html.match(/class="tag-s"/g) ?? []).length, 2);
});
