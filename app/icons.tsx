import type { ReactNode } from 'react';

/**
 * Hand-authored 24x24 glyphs, drawn at 18-20px. No icon font or CDN.
 * Stroke 1.75 with a partial tint fill on the main body, so they do not read as a thin outline set.
 */
const TINT = { fill: 'currentColor', fillOpacity: 0.16 } as const;

const PATHS = {
  home: (
    <>
      <path d="M3.5 10.5 12 3.5l8.5 7V19a1.5 1.5 0 0 1-1.5 1.5h-4v-5.5h-6v5.5H5A1.5 1.5 0 0 1 3.5 19z" {...TINT} />
    </>
  ),
  search: (
    <>
      <circle cx="10.5" cy="10.5" r="6.5" {...TINT} />
      <path d="m20 20-4.9-4.9" />
    </>
  ),
  chart: (
    <>
      <rect x="4" y="12" width="4" height="8" rx="1" {...TINT} />
      <rect x="10" y="4" width="4" height="16" rx="1" {...TINT} />
      <rect x="16" y="9" width="4" height="11" rx="1" {...TINT} />
    </>
  ),
  history: (
    <>
      <circle cx="12" cy="12" r="8.5" {...TINT} />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="8.5" {...TINT} />
      <path d="M12 11v5M12 8h.01" />
    </>
  ),
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  panel: (
    <>
      <rect x="3.5" y="4.5" width="17" height="15" rx="3" />
      <path d="M9 4.5v15" />
    </>
  ),
  close: <path d="m6 6 12 12M18 6 6 18" />,
  chevronDown: <path d="m6 9 6 6 6-6" />,
  chevronLeft: <path d="m15 6-6 6 6 6" />,
  chevronRight: <path d="m9 6 6 6-6 6" />,
  arrowLeft: <path d="M19 12H5M11 6l-6 6 6 6" />,
  arrowRight: <path d="M5 12h14M13 6l6 6-6 6" />,
  sliders: (
    <>
      <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
      <circle cx="15" cy="7" r="2" {...TINT} />
      <circle cx="9" cy="17" r="2" {...TINT} />
    </>
  ),
  calendar: (
    <>
      <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" {...TINT} />
      <path d="M3.5 10h17M8 3v4M16 3v4" />
    </>
  ),
  external: <path d="M14 4h6v6M20 4 10.5 13.5M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  cross: <path d="m7 7 10 10M17 7 7 17" />,
  refresh: (
    <>
      <path d="M20 12a8 8 0 1 1-2.3-5.7L20 8.5" />
      <path d="M20 4v4.5h-4.5" />
    </>
  ),
  building: (
    <>
      <path d="M5 20.5V5.5A1.5 1.5 0 0 1 6.5 4h7A1.5 1.5 0 0 1 15 5.5v15" {...TINT} />
      <path d="M15 10h3.5A1.5 1.5 0 0 1 20 11.5v9M3.5 20.5h17M8.5 8h3M8.5 12h3M8.5 16h3" />
    </>
  ),
  seat: (
    <>
      <circle cx="9" cy="8.5" r="3.5" {...TINT} />
      <path d="M2.5 20a6.5 6.5 0 0 1 13 0zM16 5.3a3.5 3.5 0 0 1 0 6.4M18 14.3A6.5 6.5 0 0 1 21.5 20" />
    </>
  ),
  briefcase: (
    <>
      <rect x="3.5" y="7.5" width="17" height="12.5" rx="2.5" {...TINT} />
      <path d="M9 7.5V6a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 6v1.5M3.5 13h17" />
    </>
  ),
  list: (
    <>
      <rect x="4" y="3.5" width="16" height="17" rx="2.5" {...TINT} />
      <path d="M8 8.5h8M8 12.5h8M8 16.5h5" />
    </>
  ),
  pin: (
    <>
      <path d="M12 21s-6.5-5.7-6.5-11a6.5 6.5 0 0 1 13 0c0 5.3-6.5 11-6.5 11z" {...TINT} />
      <circle cx="12" cy="10" r="2.3" />
    </>
  ),
  timer: (
    <>
      <circle cx="12" cy="13.5" r="7.5" {...TINT} />
      <path d="M12 9.5v4l2.5 1.5M9.5 3h5" />
    </>
  ),
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  return (
    <svg
      className="icon"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {PATHS[name]}
    </svg>
  );
}

/** Own mark: an orange compass needle framed by the letter C. */
export function LogoMark({ size = 36 }: { size?: number }) {
  return (
    <svg className="logo-mark" width={size} height={size} viewBox="34 44 180 168" aria-hidden="true" focusable="false">
      <path d="M150 71a64 64 0 1 0 0 114" fill="none" stroke="#E8490C" strokeWidth="23" strokeLinecap="round" />
      <path
        fill="#E8490C"
        fillRule="evenodd"
        d="M198 74c3-1 6 2 5 5l-28 72a9 9 0 0 1-5 5l-53 12c-3 1-6-2-5-5l9-56a9 9 0 0 1 5-5l72-28ZM148 116a13 13 0 1 0 0 26 13 13 0 0 0 0-26Z"
      />
    </svg>
  );
}

export function Wordmark() {
  return <span className="wordmark">CPNS Explorer</span>;
}

/** Hand-drawn wavy underline for the hero keyword. */
export function Squiggle() {
  return (
    <svg className="squiggle" viewBox="0 0 300 14" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <path d="M3 8c15-8 30-8 45 0s30 8 45 0 30-8 45 0 30 8 45 0 30-8 45 0 30 8 45 0 20-4 27-1" fill="none" stroke="#f05100" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

/** Hand-drawn arrow from a sticker down to the search field. Both point down toward the search field; `flip` is the mirror used by the left-hand sticker. */
export function StickerArrow({ flip = false }: { flip?: boolean }) {
  return (
    <svg
      className={flip ? 'sticker-arrow sticker-arrow-r' : 'sticker-arrow sticker-arrow-l'}
      width="44"
      height="48"
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M3 4c22-1 34 12 34 35" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      <path d="M27 31 37 43 46 30" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}