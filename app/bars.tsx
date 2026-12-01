import { number } from './components.ts';
import { percent } from '../lib/aggregate.ts';

type BarRow = { name: string; kursi: number; formasi: number };

/** Horizontal share bars; `max` is the denominator for the fill, `total` for the percent label. */
export function BarList({ rows, total, label }: { rows: BarRow[]; total: number; label: string }) {
  const max = rows.reduce((m, r) => Math.max(m, r.kursi), 0);
  return (
    <ol className="bar-list" aria-label={label}>
      {rows.map((r) => (
        <li className="bar-row" key={r.name}>
          <span className="bar-name">
            {r.name}
            <span className="hint"> · {number(r.formasi)} formasi</span>
          </span>
          <span className="bar-val">{number(r.kursi)}</span>
          <span className="bar-pct">{percent(r.kursi, total)}%</span>
          <span className="bar-track" aria-hidden="true">
            <span className="bar-fill" style={{ width: `${max > 0 ? (r.kursi / max) * 100 : 0}%`, display: 'block' }} />
          </span>
        </li>
      ))}
    </ol>
  );
}
