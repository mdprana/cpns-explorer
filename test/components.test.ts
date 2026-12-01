import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { BannerView, ErrorBox } from '../app/components.ts';
import { banner } from '../lib/banner.ts';
import type { FeedMeta } from '../lib/wire.ts';

const meta = (over: Partial<FeedMeta> = {}): FeedMeta => ({
  acquired_at: '2026-11-30T06:13:00Z',
  source: 'live',
  cpns_rows: 7243,
  seats: 91596,
  invalid_rows: 0,
  excluded_non_cpns: 2012,
  ...over,
});

const NOW = Date.parse('2026-11-30T06:13:00Z');

test('banner renders the acquisition line for fresh live data', () => {
  const html = renderToString(createElement(BannerView, { banner: banner(meta(), NOW) }));
  assert.ok(html.includes('Data portal diambil'));
  assert.ok(html.includes('30 Nov 2026, 14:13 WITA'));
  assert.ok(html.includes('role="status"'));
  assert.ok(!html.includes('<svg'));
});

test('banner renders the stale notice for old live data', () => {
  const html = renderToString(
    createElement(BannerView, { banner: banner(meta({ acquired_at: '2026-11-30T03:00:00Z' }), NOW) }),
  );
  assert.ok(html.includes('Data portal diambil'));
  assert.ok(html.includes('<svg'));
  assert.ok(html.includes('width="16"'));
  assert.ok(html.includes('<strong>Server SSCASN BKN sedang tidak merespons</strong>, jadi data belum bisa diperbarui'));
});

test('banner renders the snapshot fallback notice', () => {
  const html = renderToString(
    createElement(BannerView, { banner: banner(meta({ source: 'snapshot' }), NOW) }),
  );
  assert.ok(html.includes('Data portal diambil'));
  assert.ok(html.includes('<svg'));
  assert.ok(html.includes('width="16"'));
  assert.ok(html.includes('dari salinan tersimpan'));
  assert.ok(html.includes('<strong>Server SSCASN BKN sedang tidak merespons</strong>, jadi data belum bisa diperbarui'));
});

test('banner renders nothing without a banner', () => {
  const html = renderToString(createElement(BannerView, { banner: null }));
  assert.equal(html, '');
});

test('error box renders the fixed title and a retry button', () => {
  const html = renderToString(createElement(ErrorBox, { kind: 'status', onRetry: () => {} }));
  assert.ok(html.includes('Data tidak dapat dimuat'));
  assert.ok(html.includes('role="alert"'));
  assert.ok(html.includes('Coba lagi'));
});

test('error box renders every error kind without a retry button', () => {
  for (const kind of ['network', 'status', 'too-large', 'decode'] as const) {
    const html = renderToString(createElement(ErrorBox, { kind }));
    assert.ok(html.includes('Data tidak dapat dimuat'));
    assert.ok(!html.includes('Coba lagi'));
  }
});
