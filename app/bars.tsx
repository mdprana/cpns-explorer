import { number } from './components.ts';
import { percent } from '../lib/aggregate.ts';

type BarRow = { name: string; kursi: number; formasi: number };

const PALETTE = ['orange', 'blue', 'green', 'purple', 'amber'] as const;

/** Ranked horizontal share bars; bar width and label share one basis: the row's percent of `total`. Colors rotate by rank. */
export function BarList({ rows, total, label }: { rows: BarRow[]; total: number; label: string }) {
  return (
    <ol className="bar-list" aria-label={label}>
      {rows.map((r, i) => {
        const exact = total > 0 ? (r.kursi / total) * 100 : 0;
        const pct = percent(r.kursi, total);
        return (
          <li className="bar-row" key={r.name} title={`${r.name}: ${number(r.kursi)} kursi, ${number(Math.round(exact * 10) / 10)}% dari total`}>
            <span className="bar-rank" aria-hidden="true">{i + 1}</span>
            <span className="bar-name">
              <span className="bar-name-t">{r.name}</span>
              <span className="hint bar-name-n"> · {number(r.formasi)} formasi</span>
            </span>
            <span className="bar-val">{number(r.kursi)}</span>
            <span className="bar-pct">{pct === 0 && r.kursi > 0 ? '<1' : pct}%</span>
            <span className="bar-track" aria-hidden="true">
              <span
                className={`bar-fill bar-c-${PALETTE[i % PALETTE.length]}`}
                style={{ width: `${Math.min(100, exact)}%`, minWidth: r.kursi > 0 ? 4 : 0 }}
              />
            </span>
          </li>
        );
      })}
    </ol>
  );
}
