/** Registration close date as quoted by the public sources in .agent-briefs/refs (formasi_cpns_2026.txt). */
export const CLOSE_DATE = { year: 2026, month: 12, day: 21 } as const;
export const CLOSE_LABEL = '21 Desember 2026';

const DAY_MS = 86_400_000;
const WIB_OFFSET_MS = 7 * 3_600_000;

const dayIndex = (utcMs: number) => Math.floor((utcMs + WIB_OFFSET_MS) / DAY_MS);

/** Whole calendar days (Asia/Jakarta, UTC+7) from the date of nowMs to the close date. Negative once closed. */
export function daysLeft(nowMs: number): number {
  const close = Date.UTC(CLOSE_DATE.year, CLOSE_DATE.month - 1, CLOSE_DATE.day) / DAY_MS;
  return close - dayIndex(nowMs);
}

export function countdownText(days: number | null): string {
  const head = `Pendaftaran CPNS 2026 ditutup ${CLOSE_LABEL}`;
  if (days === null) return head;
  if (days < 0) return `Pendaftaran CPNS 2026 ditutup pada ${CLOSE_LABEL}`;
  if (days === 0) return `${head}, hari ini`;
  return `${head}, ${days} hari lagi`;
}
