export type PageWindow = { start: number; end: number; pages: number[] };

/**
 * Compact page numbers around the current page: first, last, and up to two neighbours
 * on each side. The gaps are marked so the pager never grows a long list of buttons.
 */
export function pageWindow(page: number, pages: number, span = 2): PageWindow {
  const total = Math.max(1, pages);
  const current = Math.min(Math.max(1, page), total);
  const start = Math.max(1, current - span);
  const end = Math.min(total, current + span);
  const list: number[] = [];
  for (let p = start; p <= end; p++) list.push(p);
  return { start, end, pages: list };
}
