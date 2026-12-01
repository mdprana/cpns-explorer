# CPNS explorer

Public, no-login explorer for SSCASN CPNS vacancies. Type an education major and see which current
CPNS formasi list it, plus bounded 2024 score context only where an exact, unambiguous 2024 match
exists. Informational only; not affiliated with BKN.

## What it does

- Searches current CPNS formasi by education, instansi, jabatan, lokasi, jenis formasi and age.
- Shows seats, requirements, job description and income range per formasi.
- Shows aggregate 2024 score context only for exact crosswalk matches (3 instansi, not national).
- Treats 2024 as history, never as a prediction for 2026, and never shows chance or percentile.

## Data sources and limits

- Current vacancies: the SSCASN portal API (`https://api-rekrutmen.bkn.go.id/portal/api/spf`).
  The app makes one fixed upstream request; the bundled `data/snapshot.json` is a compact projection
  acquired 2026-11-30 06:13 UTC (14:13 WITA) and is used only when a build cannot reach the portal.
- `data/history-2024.json` and `data/crosswalk-2024.json`: aggregates for 2024 from three agencies.
  Score sets with fewer than 3 values are suppressed. Unmatched or renamed units are never guessed.
- The portal data here is a subset of the national allocation; PPPK is out of scope.

## Setup

Requires Node 22.18+ (built and tested on 22.23.5).

```sh
npm install
npm test
npx eslint .
npm run build
npm start
```

Regenerate the bundled snapshot from a saved portal body with the real acquisition time:

```sh
node scripts/snapshot.ts path/to/sscasn-raw.json 2026-11-30T06:13:00Z
```

Without arguments `scripts/snapshot.ts` fetches the portal once and records the actual time.

The workflow `.github/workflows/refresh-snapshot.yml` runs `scripts/refresh-snapshot.sh` every 30 minutes. It commits `data/snapshot.json` when the data changed or the copy is over 24 hours old. It only works while the BKN server responds; when it does not, the last snapshot stays.

`node scripts/parity.ts path/to/sscasn-raw.json` compares every projected field against an
independent Python projection.

## Disclaimer

This site is not affiliated with, endorsed by, or operated by BKN or any government agency.
Always verify against the official SSCASN portal.
