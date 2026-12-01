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

function warnIcon(): ReactNode {
  return createElement(
    'svg',
    {
      className: 'banner-icon',
      width: 16,
      height: 16,
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: 'currentColor',
      strokeWidth: 2,
      strokeLinecap: 'round',
      strokeLinejoin: 'round',
      'aria-hidden': 'true',
      focusable: 'false',
    },
    createElement('path', { d: 'M12 3 2.5 20h19z', fill: 'currentColor', fillOpacity: 0.14 }),
    createElement('path', { d: 'M12 9v5M12 17.5h.01' }),
  );
}

const BANNER_EMPH = /(\d{1,2} [A-Za-z]+ \d{4}, \d{2}:\d{2} WITA|Server SSCASN BKN sedang tidak merespons)/;
const BANNER_DATE = /^\d{1,2} [A-Za-z]+ \d{4}, \d{2}:\d{2} WITA$/;

export function BannerView({ banner }: { banner: Banner | null }): ReactNode {
  if (!banner) return null;
  const parts = banner.text.split(BANNER_EMPH);
  const textNode = createElement(
    'span',
    null,
    parts.map((part, i) => {
      if (i % 2 !== 1) return part;
      return BANNER_DATE.test(part)
        ? createElement('strong', { key: i, className: 'banner-date' }, part)
        : createElement('strong', { key: i }, part);
    }),
  );
  return createElement(
    'p',
    { className: `banner ${banner.kind}`, role: 'status' },
    banner.kind !== 'fresh' ? warnIcon() : null,
    textNode,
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
