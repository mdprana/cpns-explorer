import { waktuWita } from './format.ts';
import type { FeedMeta } from './wire.ts';

export const STALE_HOURS = 2;

export type Banner = { kind: 'fresh' | 'stale' | 'snapshot'; text: string };

/** The one site-wide date format: "30 Nov 2026, 14:13 WITA". Unparseable input is returned as is. */
export function wita(iso: string): string {
  const w = waktuWita(iso);
  return w ? `${w.tanggal}, ${w.jam}` : iso;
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
  const skipped = meta.invalid_rows > 0 ? `${meta.invalid_rows} formasi tidak ditampilkan (data tidak lengkap di portal).` : '';
  if (meta.source === 'snapshot') {
    return {
      kind: 'snapshot',
      text: `Data portal diambil ${when} dari salinan tersimpan. Server SSCASN BKN sedang tidak merespons, jadi data belum bisa diperbarui.${
        skipped ? ` ${skipped}` : ''
      }`,
    };
  }
  if (ageHours(meta.acquired_at, nowMs) > STALE_HOURS) {
    return {
      kind: 'stale',
      text: `Data portal diambil ${when}. Server SSCASN BKN sedang tidak merespons, jadi data belum bisa diperbarui.${
        skipped ? ` ${skipped}` : ''
      }`,
    };
  }
  return { kind: 'fresh', text: `Data portal diambil ${when}${skipped ? `. ${skipped}` : ''}` };
}

/** One honest source line: date and time once, the outage cause only when the copy is a snapshot or stale. */
export function sourceNote(meta: FeedMeta, kind: Banner['kind']): string {
  const when = wita(meta.acquired_at);
  const head =
    kind === 'snapshot'
      ? `Salinan tersimpan dari portal SSCASN, diambil ${when}. Server SSCASN BKN sedang tidak merespons, jadi data belum bisa diperbarui.`
      : kind === 'stale'
        ? `Data dari portal SSCASN, diambil ${when}. Server SSCASN BKN sedang tidak merespons, jadi data belum bisa diperbarui.`
        : `Data dari portal SSCASN, diambil ${when}.`;
  return meta.invalid_rows > 0 ? `${head} ${meta.invalid_rows} formasi tidak ditampilkan (data tidak lengkap di portal).` : head;
}
