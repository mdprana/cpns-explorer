import snapshot from '../../../data/snapshot.json' with { type: 'json' };
import { acquireLive } from '../../../lib/feed.ts';
import { decodeFeed, serializeFeed, type WireFeed } from '../../../lib/wire.ts';

export const dynamic = 'force-static';
export const revalidate = 1800;
export const runtime = 'nodejs';

const JSON_HEADERS = { 'content-type': 'application/json; charset=utf-8' };

export async function GET() {
  try {
    const { text } = await acquireLive();
    return new Response(text, { headers: JSON_HEADERS });
  } catch (e) {
    if (process.env.NEXT_PHASE === 'phase-production-build') {
      const wire = snapshot as unknown as WireFeed;
      if (decodeFeed(wire).meta.source !== 'snapshot') throw new Error('snapshot not labelled');
      console.error(`[feed] build-time fallback to bundled snapshot: ${String(e)}`);
      return new Response(serializeFeed(wire), { headers: JSON_HEADERS });
    }
    console.error(`[feed] refresh failed, last good kept: ${String(e)}`);
    throw e;
  }
}
