import { unstable_cache } from 'next/cache';
import { createTimelineSource, TIMELINE_REVALIDATE } from '../../../lib/timeline-server.ts';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const source = createTimelineSource();
const cachedTimeline = unstable_cache(async () => {
  try { return await source.refresh(); }
  catch (error) {
    const lastGood = source.status();
    if (lastGood.unavailable) throw error;
    return lastGood;
  }
}, ['official-cpns-timeline-2026-v1'], { revalidate: TIMELINE_REVALIDATE });

export async function GET() {
  try {
    const data = source.status(await cachedTimeline());
    return Response.json(data, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    const data = source.status();
    return Response.json(data, { status: data.unavailable ? 503 : 200, headers: { 'Cache-Control': 'no-store' } });
  }
}
