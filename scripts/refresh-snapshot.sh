#!/usr/bin/env bash
# Refresh data/snapshot.json from BKN. Never fails the job: when upstream is down the last snapshot stays.
# Writes changed=true|false to $GITHUB_OUTPUT (or stdout when unset). Backup lives next to the repo's data dir.
set -uo pipefail
cd "$(dirname "$0")/.."
SNAP=data/snapshot.json
OLD="${RUNNER_TEMP:-.work}/snapshot.old.json"
OUT="${GITHUB_OUTPUT:-/dev/stdout}"
mkdir -p "$(dirname "$OLD")"
cp "$SNAP" "$OLD"

if ! node scripts/snapshot.ts; then
  echo "upstream unavailable, keeping last snapshot"
  cp "$OLD" "$SNAP"
  echo "changed=false" >> "$OUT"
  exit 0
fi

changed=$(node -e '
  const fs = require("fs");
  const o = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
  const n = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
  const strip = (f) => JSON.stringify({ ...f, meta: { ...f.meta, acquired_at: null } });
  const age = Date.now() - Date.parse(o.meta.acquired_at);
  console.log(Number.isNaN(age) || age > 24 * 3600 * 1000 || strip(o) !== strip(n) ? "true" : "false");
' "$OLD" "$SNAP")

if [ "$changed" != "true" ]; then
  echo "data unchanged and snapshot under 24h old, not committing"
  cp "$OLD" "$SNAP"
fi
echo "changed=$changed" >> "$OUT"
