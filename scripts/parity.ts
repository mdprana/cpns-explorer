// Full parity check against the private raw S1 body (never copied into the public tree).
//   node scripts/parity.ts <raw.json>
// Decodes the committed data/snapshot.json with the TS decoder and compares every projected
// field of every row against an independent Python projection (scripts/parity_dump.py).
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { decodeFeed, encodeFeed, serializeFeed, type Vacancy } from '../lib/wire.ts';
import { acceptFeed, buildWire } from '../lib/feed.ts';

const rawPath = process.argv[2];
if (!rawPath) throw new Error('usage: node scripts/parity.ts <raw.json>');
const assert = (cond: unknown, msg: string) => {
  if (!cond) throw new Error(`parity FAIL: ${msg}`);
};

const snapshot = JSON.parse(readFileSync(new URL('../data/snapshot.json', import.meta.url), 'utf8'));
const decoded = decodeFeed(snapshot);
const raw = JSON.parse(readFileSync(rawPath, 'utf8'));
const accepted = acceptFeed(raw);

const python = JSON.parse(execFileSync('python3', ['scripts/parity_dump.py', rawPath], {
  encoding: 'utf8', maxBuffer: 512 * 1024 * 1024,
})) as { rows: Vacancy[]; seats: number; excluded: number; ids: number };

assert(decoded.rows.length === 7243, `snapshot rows ${decoded.rows.length}`);
assert(decoded.meta.seats === 91596, `snapshot seats ${decoded.meta.seats}`);
assert(decoded.meta.excluded_non_cpns === 2012, `snapshot excluded ${decoded.meta.excluded_non_cpns}`);
assert(python.rows.length === 7243, `python rows ${python.rows.length}`);
assert(python.seats === 91596, `python seats ${python.seats}`);
assert(python.excluded === 2012, `python excluded ${python.excluded}`);
assert(python.ids === 9255, `python ids ${python.ids}`);
assert(new Set(decoded.rows.map((r) => r.id)).size === 7243, 'unique ids');
assert(JSON.stringify(decoded.rows) === JSON.stringify(python.rows), 'snapshot TS decode != python projection');
assert(JSON.stringify(accepted.rows) === JSON.stringify(python.rows), 'fresh TS encode != python projection');

const rebuilt = buildWire(accepted, decoded.meta.acquired_at, 'snapshot');
const bytes = Buffer.byteLength(rebuilt.text);
assert(bytes <= 4 * 1024 * 1024, `wire ${bytes} over 4 MiB`);
assert(JSON.stringify(decodeFeed(JSON.parse(rebuilt.text)).rows) === JSON.stringify(python.rows), 'round-trip');
const reencoded = serializeFeed(encodeFeed(accepted.rows, decoded.meta));
assert(Buffer.byteLength(reencoded) === bytes, 'encode not deterministic');

console.log(`parity ok rows=${decoded.rows.length} seats=${decoded.meta.seats} excluded=${decoded.meta.excluded_non_cpns} raw_ids=${python.ids} wire_bytes=${bytes} all_17_fields_equal=true`);
