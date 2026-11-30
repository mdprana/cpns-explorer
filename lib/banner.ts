import type { FeedMeta } from './wire.ts';

export const STALE_HOURS = 2;

export type Banner = { kind: 'fresh' | 'stale' | 'snapshot'; text: string };

/** Format an ISO instant as Indonesian WITA wall time (UTC+8). */
export function wita(iso: string): string {
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return iso;
  const d = new Date(t + 8 * 3600_000);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())} ${p(d.getUTCHours())}:${p(
    d.getUTCMinutes(),
  )} WITA`;
}

export function ageHours(acquiredAt: string, nowMs: number): number {
  const t = Date.parse(acquiredAt);
  if (Number.isNaN(t)) return Number.POSITIVE_INFINITY;
  return (nowMs - t) / 3_600_000;
}

/**
 * Visibility banners per spec section 10. Always states the acquisition time.
 * Snapshot source always wins over the live-age rule because the snapshot is a fallback copy.
 */
export function banner(meta: FeedMeta, nowMs: number): Banner {
  const when = wita(meta.acquired_at);
  const skipped = meta.invalid_rows > 0 ? `${meta.invalid_rows} baris dilewati karena tidak valid.` : '';
  if (meta.source === 'snapshot') {
    return {
      kind: 'snapshot',
      text: `Data portal diambil ${when} dari salinan tersimpan. Pembaruan otomatis sedang tertunda.${
        skipped ? ` ${skipped}` : ''
      }`,
    };
  }
  if (ageHours(meta.acquired_at, nowMs) > STALE_HOURS) {
    return {
      kind: 'stale',
      text: `Data portal diambil ${when}. Pembaruan otomatis lebih lambat dari biasanya.${
        skipped ? ` ${skipped}` : ''
      }`,
    };
  }
  return { kind: 'fresh', text: `Data portal diambil ${when}${skipped ? `. ${skipped}` : ''}` };
}
