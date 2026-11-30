// Usage:
//   node scripts/snapshot.ts                       fetch S1 once, write data/snapshot.json with the real acquisition time
//   node scripts/snapshot.ts <raw.json> <ISO-Z>    offline bootstrap from a previously saved S1 body
//
// The bundled data/snapshot.json was bootstrapped offline from an S1 body saved on 2026-11-30
// at 14:13 WITA, which is 2026-11-30T06:13:00Z. That is the recorded acquisition time; it is not
// reset on later refresh failures.
import { readFileSync, writeFileSync } from 'node:fs';
import { acceptFeed, buildWire, fetchUpstream } from '../lib/feed.ts';

const [rawPath, acquiredArg] = process.argv.slice(2);
let body: unknown;
let acquiredAt: string;
if (rawPath) {
  if (!acquiredArg || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(acquiredArg)) {
    throw new Error('offline mode needs the real acquisition time as second argument (ISO, Z)');
  }
  body = JSON.parse(readFileSync(rawPath, 'utf8'));
  acquiredAt = acquiredArg;
} else {
  body = await fetchUpstream();
  acquiredAt = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
}
const accepted = acceptFeed(body);
const { text } = buildWire(accepted, acquiredAt, 'snapshot');
writeFileSync(new URL('../data/snapshot.json', import.meta.url), text);
console.log(`snapshot rows=${accepted.rows.length} invalid=${accepted.invalid} excluded=${accepted.excluded} bytes=${Buffer.byteLength(text)} acquired_at=${acquiredAt}`);
