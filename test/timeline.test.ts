import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { spawnSync } from 'node:child_process';
import { EVENT_ID, jakartaDate, parseTimeline, sourceTimestamp, timelineState, type Stage } from '../lib/timeline.ts';
import { createTimelineSource } from '../lib/timeline-server.ts';

function syntheticPayload() {
  return { status: 200, error: false, data: Array.from({ length: 22 }, (_, institution) => ({
    event_id: EVENT_ID, event_tahun: '2026', jenis_pengadaan_id: 2,
    rekrutmen_instansi_id: `synthetic-instansi-${institution}`, rekrutmen_instansi_nama: `Synthetic instansi ${institution}`,
    rekrutmen_tahapan: Array.from({ length: 26 }, (_, index) => ({ id: `synthetic-${institution}-${index}`, nama: index === 0 ? 'Pendaftaran' : null, urutan: index === 25 ? 24 : index + 1, tanggal_mulai: '2026-11-27 23:59:00', tanggal_akhir: '2027-01-04 23:59:00', tanggal_final: null })),
  })) };
}
const syntheticStages: Stage[] = [
  { id: 'synthetic-announcement', name: 'Pengumuman', order: 1, start: '2026-11-25T23:59:00+07:00', end: '2026-12-09T23:59:00+07:00' },
  { id: 'synthetic-administration', name: 'Administrasi', order: 3, start: '2026-11-27T00:01:00+07:00', end: '2027-01-04T23:59:00+07:00' },
  { id: 'synthetic-registration', name: 'Pendaftaran', order: 2, start: '2026-11-27T23:59:00+07:00', end: '2026-12-21T23:59:00+07:00' },
  { id: 'synthetic-next', name: 'Tahap berikut', order: 4, start: '2027-01-06T00:01:00+07:00', end: '2027-01-08T23:59:00+07:00' },
];

test('synthetic timeline: WIB timezone independent of browser/host timezone', () => {
  const moduleUrl = new URL('../lib/timeline.ts', import.meta.url).href;
  const script = `import { jakartaDate, timelineState } from ${JSON.stringify(moduleUrl)}; const instant = new Date('2026-12-01T17:00:00Z'); console.log(JSON.stringify({ date: jakartaDate(instant), state: timelineState(instant, ${JSON.stringify(syntheticStages)}), local: instant.getDate() }));`;
  const results = ['America/Los_Angeles', 'Asia/Tokyo'].map((TZ) => {
    const result = spawnSync(process.execPath, ['--input-type=module', '-e', script], { encoding: 'utf8', env: { ...process.env, TZ } });
    assert.equal(result.status, 0, result.stderr);
    return JSON.parse(result.stdout);
  });
  assert.notEqual(results[0].local, results[1].local);
  assert.equal(results[0].date, '2026-12-02');
  assert.deepEqual(results[1].state, results[0].state);
});

test('synthetic timeline: exact inclusive bounds, overlaps, registration priority, gap and year rollover', () => {
  const state = (date: string) => timelineState(new Date(date), syntheticStages);
  assert.equal(jakartaDate(new Date('2026-12-31T17:00:00Z')), '2027-01-01');
  assert.equal(state('2026-11-25T23:58:59+07:00').phase, 'before');
  assert.equal(state('2026-11-25T23:59:00+07:00').active.length, 1);
  assert.equal(state('2026-11-27T23:58:59+07:00').active.length, 2);
  assert.equal(state('2026-12-02T00:00:00Z').active.length, 3);
  assert.equal(state('2026-12-02T00:00:00Z').primary?.name, 'Pendaftaran');
  assert.equal(state('2026-12-21T23:59:00+07:00').primary?.name, 'Pendaftaran');
  assert.equal(state('2026-12-21T23:59:01+07:00').primary?.name, 'Administrasi');
  assert.equal(state('2027-01-01T00:00:00+07:00').active.length, 1);
  assert.equal(state('2027-01-05T00:00:00+07:00').phase, 'gap');
  assert.equal(state('2027-01-09T00:00:00+07:00').phase, 'after');
});

test('synthetic API: preserves IDs, null names, duplicate order and stable sort', () => {
  const parsed = parseTimeline(syntheticPayload());
  assert.equal(parsed.length, 22);
  assert.equal(parsed[0].stages.length, 26);
  assert.match(parsed[0].stages[1].name, /Nama tahap belum tersedia/);
  assert.equal(parsed[0].stages.filter((stage) => stage.order === 24).length, 2);
  assert.match(parsed[0].stages[0].id, /synthetic/);
});

test('synthetic API: ignores unrelated events, rejects corrupt target event', () => {
  const payload = syntheticPayload();
  payload.data.push({ event_id: 'unrelated-event', event_tahun: '2026', jenis_pengadaan_id: 5, rekrutmen_instansi_id: 'x', rekrutmen_instansi_nama: 'Unrelated', rekrutmen_tahapan: [] } as never);
  assert.equal(parseTimeline(payload).length, 22);
  const target = syntheticPayload();
  target.data[0].jenis_pengadaan_id = 3;
  assert.throws(() => parseTimeline(target), /Wrong CPNS/);
});

test('synthetic API: rejects corrupt CPNS without publishing partial data', () => {
  for (const mutate of [
    (p: ReturnType<typeof syntheticPayload>) => { p.data[0].event_id = 'wrong'; },
    (p: ReturnType<typeof syntheticPayload>) => { p.data[0].event_tahun = '2027'; },
    (p: ReturnType<typeof syntheticPayload>) => { p.data[0].jenis_pengadaan_id = 3; },
    (p: ReturnType<typeof syntheticPayload>) => { p.data[0].rekrutmen_tahapan.pop(); },
    (p: ReturnType<typeof syntheticPayload>) => { p.data.pop(); },
    (p: ReturnType<typeof syntheticPayload>) => { p.data[0].rekrutmen_tahapan[0].tanggal_mulai = '2026-02-30 00:00:00'; },
    (p: ReturnType<typeof syntheticPayload>) => { p.data[0].rekrutmen_tahapan[0].tanggal_akhir = '2026-01-01 00:00:00'; },
    (p: ReturnType<typeof syntheticPayload>) => { p.data[0].rekrutmen_tahapan[1].id = p.data[0].rekrutmen_tahapan[0].id; },
  ]) { const payload = syntheticPayload(); mutate(payload); assert.throws(() => parseTimeline(payload)); }
  for (const invalid of ['2026-13-01 00:00:00', '2026-12-01 24:00:00', '2028-01-01 00:00:00', '2026-02-29 00:00:00']) assert.throws(() => sourceTimestamp(invalid));
});

test('synthetic source: changed source updates digest, unchanged content retains update time', async () => {
  let now = new Date('2026-12-02T00:00:00Z');
  const payload = syntheticPayload();
  const source = createTimelineSource(async (url, options) => {
    assert.equal(url, 'https://api-rekrutmen.bkn.go.id/portal/api/tahapan');
    assert.equal(options?.redirect, 'error');
    assert.equal(options?.cache, 'no-store');
    return Response.json(payload);
  }, () => now);
  const first = await source.refresh();
  now = new Date('2026-12-02T00:15:00Z');
  const unchanged = await source.refresh();
  assert.equal(unchanged.lastSuccessfulUpdate, first.lastSuccessfulUpdate);
  assert.notEqual(unchanged.lastChecked, first.lastChecked);
  payload.data[0].rekrutmen_tahapan[0].tanggal_akhir = '2027-01-05 23:59:00';
  now = new Date('2026-12-02T00:30:00Z');
  const changed = await source.refresh();
  assert.notEqual(changed.contentDigest, first.contentDigest);
  assert.equal(changed.lastSuccessfulUpdate, now.toISOString());
  assert.equal(changed.sourceRevision, null);
});

for (const failure of ['HTTP', 'timeout', 'invalid', 'oversize', 'redirect']) test(`synthetic source: ${failure} retains last good, cold failure unavailable`, async () => {
  let fail = false;
  let now = new Date('2026-12-02T00:00:00Z');
  const source = createTimelineSource(async () => {
    if (!fail) return Response.json(syntheticPayload());
    if (failure === 'HTTP') return new Response('', { status: 503 });
    if (failure === 'invalid') return Response.json({ status: 200, error: false, data: [] });
    if (failure === 'oversize') return new Response('x'.repeat(1024 * 1024 + 1));
    throw new Error(failure);
  }, () => now);
  const good = await source.refresh();
  fail = true;
  now = new Date('2026-12-02T00:15:00Z');
  await assert.rejects(source.refresh());
  const retained = source.status();
  assert.deepEqual(retained.institutions, good.institutions);
  assert.equal(retained.lastSuccessfulUpdate, good.lastSuccessfulUpdate);
  assert.equal(retained.lastChecked, now.toISOString());
  assert.equal(retained.stale, true);
  assert.equal(retained.unavailable, false);
  fail = false;
  await source.refresh();
  assert.equal(source.status().stale, false);
  const cold = createTimelineSource(async () => { throw new Error('offline'); });
  await assert.rejects(cold.refresh());
  assert.equal(cold.status().unavailable, true);
  assert.deepEqual(cold.status().institutions, []);
});
