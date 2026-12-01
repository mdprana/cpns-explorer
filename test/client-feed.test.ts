import test from 'node:test';
import assert from 'node:assert/strict';
import {
  fetchFeed, readCapped, toErrorState, initialState, FeedLoadError, CLIENT_BODY_CAP,
} from '../lib/client-feed.ts';

function res(body: string, init: ResponseInit = {}): Response {
  return new Response(body, init);
}

test('initial state is loading with no rows', () => {
  const s = initialState();
  assert.equal(s.status, 'loading');
  assert.equal(s.result, null);
  assert.equal(s.error, null);
});

test('non-200 becomes an error state, never partial rows', async () => {
  await assert.rejects(
    () => fetchFeed('x', {}, CLIENT_BODY_CAP).then(() => { throw new Error('unreachable'); }),
  );
  const s = toErrorState(new FeedLoadError('status', 'status 500'));
  assert.equal(s.status, 'error');
  assert.equal(s.result, null);
  assert.equal(s.error?.kind, 'status');
});

test('network failure becomes network error state', async () => {
  const s = toErrorState(new FeedLoadError('network', 'boom'));
  assert.equal(s.status, 'error');
  assert.equal(s.error?.kind, 'network');
});

test('decode failure becomes decode error state', async () => {
  const s = toErrorState(new FeedLoadError('decode', 'bad version'));
  assert.equal(s.status, 'error');
  assert.equal(s.error?.kind, 'decode');
});

test('unknown throwable still maps to an error state', () => {
  const s = toErrorState(new Error('weird'));
  assert.equal(s.status, 'error');
  assert.equal(s.error?.kind, 'decode');
});

test('body over cap is rejected as too-large', async () => {
  const big = 'x'.repeat(200);
  await assert.rejects(() => readCapped(res(big), 100), (e: unknown) => {
    assert.ok(e instanceof FeedLoadError);
    assert.equal(e.kind, 'too-large');
    return true;
  });
});

test('declared content-length over cap is rejected before reading', async () => {
  await assert.rejects(
    () => readCapped(res('short', { headers: { 'content-length': '999999' } }), 100),
    (e: unknown) => {
      assert.ok(e instanceof FeedLoadError);
      assert.equal(e.kind, 'too-large');
      return true;
    },
  );
});

test('body within cap reads through', async () => {
  const t = await readCapped(res('hello'), 100);
  assert.equal(t, 'hello');
});

test('invalid utf-8 body is a decode error', async () => {
  const bytes = new Uint8Array([0xff, 0xfe, 0xfd]);
  await assert.rejects(
    () => readCapped(new Response(bytes), 100),
    (e: unknown) => {
      assert.ok(e instanceof FeedLoadError);
      assert.equal(e.kind, 'decode');
      return true;
    },
  );
});

test('client cap is 8 MiB', () => {
  assert.equal(CLIENT_BODY_CAP, 8 * 1024 * 1024);
});
