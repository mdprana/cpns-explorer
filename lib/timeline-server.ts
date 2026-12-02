import { createHash } from 'node:crypto';
import { parseTimeline, TIMELINE_SOURCE, type TimelineData } from './timeline.ts';

export const TIMELINE_REVALIDATE = 900;
const MAX_BYTES = 1024 * 1024;

export function createTimelineSource(fetcher: typeof fetch = fetch, clock: () => Date = () => new Date()) {
  let good: TimelineData | null = null;
  let lastChecked: string | null = null;
  let failed = false;
  let pending: Promise<TimelineData> | null = null;
  async function acquire(): Promise<TimelineData> {
    lastChecked = clock().toISOString();
    try {
      const response = await fetcher(TIMELINE_SOURCE, { headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' }, redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(10000) });
      if (!response.ok || !response.body) throw new Error('Timeline upstream unavailable');
      if (Number(response.headers.get('content-length')) > MAX_BYTES) { await response.body.cancel(); throw new Error('Timeline too large'); }
      const reader = response.body.getReader();
      const chunks: Uint8Array[] = [];
      let size = 0;
      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          size += value.byteLength;
          if (size > MAX_BYTES) throw new Error('Timeline too large');
          chunks.push(value);
        }
      } finally { await reader.cancel(); }
      const institutions = parseTimeline(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      const contentDigest = createHash('sha256').update(JSON.stringify(institutions)).digest('hex');
      good = { institutions, lastChecked, lastSuccessfulUpdate: good?.contentDigest === contentDigest ? good.lastSuccessfulUpdate : lastChecked, sourceRevision: null, contentDigest, stale: false, unavailable: false };
      failed = false;
      return good;
    } catch (error) { failed = true; throw error; }
  }
  return {
    refresh() {
      if (!pending) pending = acquire().finally(() => { pending = null; });
      return pending;
    },
    status(cached: TimelineData | null = good): TimelineData {
      const data = good ?? cached;
      return { institutions: [], lastSuccessfulUpdate: null, sourceRevision: null, contentDigest: null, ...data, lastChecked: lastChecked ?? data?.lastChecked ?? clock().toISOString(), stale: failed || Boolean(data && clock().getTime() - Date.parse(data.lastChecked) > TIMELINE_REVALIDATE * 1000), unavailable: !data };
    },
  };
}
