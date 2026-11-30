import test from 'node:test';
import assert from 'node:assert/strict';
import { NextRequest } from 'next/server.js';
import { proxy } from '../proxy.ts';

const call = (path: string) => proxy(new NextRequest(new Request(`http://localhost:3000${path}`)));

test('query with ?x=1 -> 400 bad request', async () => {
  const res = call('/data/feed.json?x=1');
  assert.equal(res?.status, 400);
  assert.equal(await res?.text(), 'bad request');
});

test('percent-encoded query delimiter in pathname -> 400 bad request', async () => {
  const res = call('/data/feed.json%3Fx=1');
  assert.equal(res?.status, 400);
  assert.equal(await res?.text(), 'bad request');
});

test('bare trailing ? is normalized away by the URL parser -> passes through', () => {
  const res = call('/data/feed.json?');
  assert.equal(res?.headers.get('x-middleware-next'), '1');
});

test('no query passes through', () => {
  const res = call('/data/feed.json');
  assert.equal(res?.headers.get('x-middleware-next'), '1');
});
