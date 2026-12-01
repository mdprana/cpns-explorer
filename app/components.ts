import { createElement } from 'react';
import type { ReactNode } from 'react';
import { ERROR_HINT, ERROR_TITLE, type FeedErrorKind } from '../lib/client-feed.ts';
import type { Banner } from '../lib/banner.ts';
import { wordFormat } from '../lib/format.ts';

/** Presentational parts live in a .ts module so node:test can render them without a JSX loader. */

/** Indonesian grouping: dots for thousands, comma for decimals (5.86 -> 5,86). */
export function number(n: number | null | undefined): string {
  if (n === null || n === undefined) return '-';
  const sign = n < 0 ? '-' : '';
  const [whole, fraction] = Math.abs(n).toString().split('.');
  return sign + wordFormat(Number(whole)) + (fraction ? `,${fraction}` : '');
}

export function BannerView({ banner }: { banner: Banner | null }): ReactNode {
  if (!banner) return null;
  // The acquisition time carries the trust signal, so it is emphasised instead of sitting in body copy.
  const parts = banner.text.split(/(\d{1,2} [A-Za-z]+ \d{4}, \d{2}:\d{2} WITA)/);
  return createElement(
    'p',
    { className: `banner ${banner.kind}`, role: 'status' },
    parts.map((part, i) =>
      i % 2 === 1 ? createElement('strong', { key: i, className: 'banner-date' }, part) : part,
    ),
  );
}

export function ErrorBox({ kind, onRetry }: { kind: FeedErrorKind; onRetry?: () => void }): ReactNode {
  return createElement(
    'div',
    { className: 'error-box', role: 'alert' },
    createElement('h2', null, ERROR_TITLE),
    createElement('p', null, ERROR_HINT[kind]),
    onRetry
      ? createElement('button', { type: 'button', className: 'btn', onClick: onRetry }, 'Coba lagi')
      : null,
  );
}
