'use client';

import type { ReactNode } from 'react';
import { Icon, type IconName } from './icons.tsx';
import { number } from './components.ts';
import { useDaysLeft } from './use-days-left.ts';
import { CLOSE_LABEL } from '../lib/countdown.ts';
import { STATUS_LABEL, statusMap } from '../lib/status.ts';
import { levelGroup, levelOf, normalizeKey } from '../lib/text.ts';
import type { Vacancy } from '../lib/wire.ts';

const STATUS_MAP = statusMap();

export type Tone = 'orange' | 'blue' | 'green' | 'purple' | 'amber' | 'navy';

export function StatCard({
  tone,
  icon,
  label,
  value,
  sub,
  share,
}: {
  tone: Tone;
  icon: IconName;
  label: string;
  value: string;
  sub?: string;
  share?: { part: number; total: number; of: string };
}) {
  const pct = share && share.total > 0 ? Math.round((share.part / share.total) * 1000) / 10 : 0;
  return (
    <div className="stat-card" data-tone={tone}>
      <span className={`icon-box tone-${tone}`}>
        <Icon name={icon} size={20} />
      </span>
      <div className="stat-body">
        <p className="stat-label">{label}</p>
        <p className="stat-value">{value}</p>
        {sub ? <p className="stat-sub">{sub}</p> : null}
      </div>
      {share ? (
        <div className={`stat-share bars-${tone}`}>
          <span className="bar-track" role="img" aria-label={`${number(pct)}% dari seluruh ${share.of}`}>
            <span className="bar-fill" style={{ width: `${Math.min(100, pct)}%` }} />
          </span>
          <p className="stat-sub">
            {number(pct)}% dari seluruh {share.of}
          </p>
        </div>
      ) : null}
    </div>
  );
}

export function StatusBadge({ id }: { id: string }) {
  const s = STATUS_MAP.get(id);
  if (!s) {
    return (
      <span className="hint">
        <span aria-hidden="true">-</span>
        <span className="visually-hidden">Tidak ada data 2024 yang cocok persis</span>
      </span>
    );
  }
  return (
    <span className={`status status-${s.status}`} title={`2024: ${number(s.peserta)} peserta SKD untuk ${number(s.formasi)} kursi`}>
      {STATUS_LABEL[s.status]}
    </span>
  );
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <span className={`skeleton ${className}`} aria-hidden="true" />;
}

export function SkeletonRows({ rows = 5, label = 'Memuat data portal.' }: { rows?: number; label?: string }) {
  return (
    <div className="skeleton-rows" role="status" aria-live="polite">
      <span className="visually-hidden">{label}</span>
      {Array.from({ length: rows }, (_, i) => (
        <div className="skeleton-row" key={i}>
          <Skeleton className="sk-w-40" />
          <Skeleton className="sk-w-25" />
          <Skeleton className="sk-w-10" />
        </div>
      ))}
    </div>
  );
}

export function jenjangLabels(v: Vacancy): string[] {
  const out = new Set<string>();
  for (const t of v.pendidikan) {
    const level = levelOf(normalizeKey(t));
    if (level) out.add(levelGroup(level).label);
  }
  return [...out];
}

/** Raw level codes (S-1, D-IV) in the order the portal lists them, deduped. */
export function jenjangLevels(v: Vacancy): string[] {
  const out = new Set<string>();
  for (const t of v.pendidikan) {
    const level = levelOf(normalizeKey(t));
    if (level) out.add(level);
  }
  return [...out];
}

/** Two-letter tile initial from an instansi name. */
export function initials(name: string): string {
  const words = name.replace(/[^A-Za-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

import { getInstansiLogo } from '../lib/instansi-logo.ts';

/** Instansi tile: logo if available, otherwise initials fallback. */
export function InstansiTile({ instansi, size = 56 }: { instansi: string; size?: number }) {
  const logo = getInstansiLogo(instansi);
  const style = { width: size, height: size };
  if (logo) {
    return (
      <span className="vac-tile vac-tile-logo" style={style} aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={logo} alt="" width={size} height={size} loading="lazy" />
      </span>
    );
  }
  return (
    <span className="vac-tile" style={style} aria-hidden="true">
      {initials(instansi)}
    </span>
  );
}

export type ChipTone =
  | 'blue' | 'sky' | 'cyan' | 'indigo' | 'fuchsia' | 'rose' | 'lime' | 'stone'
  | 'green' | 'purple' | 'teal' | 'amber' | 'orange' | 'yellow' | 'neutral';

export function Chip({ tone, title, children }: { tone: ChipTone; title?: string; children: ReactNode }) {
  return (
    <span className="chip-t" data-tone={tone} title={title}>
      {children}
    </span>
  );
}

const LEVEL_SHORT: Record<string, [string, ChipTone]> = {
  'S-1': ['S1', 'indigo'], 'S-2': ['S2', 'purple'], 'S-3': ['S3', 'fuchsia'],
  'D-I': ['D1', 'lime'], 'D-III': ['D3', 'teal'], 'D-IV': ['D4', 'yellow'],
  PROFESI: ['Profesi', 'rose'], DOKTER: ['Profesi', 'rose'],
  SLTA: ['SMA/SMK', 'stone'], SMA: ['SMA/SMK', 'stone'], SMK: ['SMA/SMK', 'stone'], SMU: ['SMA/SMK', 'stone'],
};

/** Short jenjang label and hue, e.g. D-IV -> D4 (yellow). Unknown codes stay neutral. */
export function levelChip(level: string): { label: string; tone: ChipTone } {
  const hit = LEVEL_SHORT[level];
  return hit ? { label: hit[0], tone: hit[1] } : { label: level, tone: 'neutral' };
}

/** Distinct short jenjang chips for a set of vacancies, in portal order. */
export function jenjangChips(rows: readonly Vacancy[]): { label: string; tone: ChipTone }[] {
  const seen = new Set<string>();
  const out: { label: string; tone: ChipTone }[] = [];
  for (const v of rows) {
    for (const level of jenjangLevels(v)) {
      const c = levelChip(level);
      if (seen.has(c.label)) continue;
      seen.add(c.label);
      out.push(c);
    }
  }
  return out;
}

export function skbTone(type: string): ChipTone {
  const t = type.toLowerCase();
  if (t.includes('non-cat')) return 'sky';
  if (t.includes('cat')) return 'blue';
  if (t.includes('psikotes')) return 'cyan';
  return 'sky';
}

/** Salary chip text from several rows: lowest min to highest max. */
export function gajiRange(rows: readonly Vacancy[]): string | null {
  let lo: number | null = null;
  let hi: number | null = null;
  for (const v of rows) {
    if (v.gajiMin === null || v.gajiMax === null) continue;
    lo = lo === null ? v.gajiMin : Math.min(lo, v.gajiMin);
    hi = hi === null ? v.gajiMax : Math.max(hi, v.gajiMax);
  }
  if (lo === null || hi === null) return null;
  return lo === hi ? `Rp ${juta(lo)}` : `Rp ${juta(lo)} – ${juta(hi)}`;
}

/** Rupiah in millions with Indonesian decimals, e.g. 6360320 -> "6,36 jt". */
export function juta(n: number): string {
  const v = n / 1_000_000;
  const s = v.toFixed(2).replace(/0+$/, '').replace(/\.$/, '');
  return `${s.replace('.', ',')} jt`;
}

/** Chip text for the salary range, or null when the portal states no salary. */
export function gajiChip(v: Vacancy): string | null {
  if (v.gajiMin === null || v.gajiMax === null) return null;
  if (v.gajiMin === v.gajiMax) return `Rp ${juta(v.gajiMin)}`;
  return `Rp ${juta(v.gajiMin)} – ${juta(v.gajiMax)}`;
}

export function lokasiText(v: Vacancy): string {
  return v.lokasi.length > 3 ? `${v.lokasi.slice(0, 3).join(', ')}, dan ${v.lokasi.length - 3} lainnya` : v.lokasi.join(', ');
}

export function gajiText(v: Vacancy): string {
  if (v.gajiMin === null || v.gajiMax === null) return 'Tidak tersedia';
  return v.gajiMin === v.gajiMax ? `Rp ${number(v.gajiMin)}` : `Rp ${number(v.gajiMin)} sampai Rp ${number(v.gajiMax)}`;
}

/** Slim inline pill: registration deadline and days left. */
export function CountdownPill(): ReactNode {
  const days = useDaysLeft();
  const close = CLOSE_LABEL.replace('Desember', 'Des');
  const tail = days === null ? '' : days < 0 ? ' · sudah ditutup' : days === 0 ? ' · hari ini' : ` · ${number(days)} hari lagi`;
  return (
    <a
      className="sbar-pill"
      href="https://sscasn.bkn.go.id"
      rel="noopener noreferrer"
      title="Tanggal menurut sumber portal. Cek ulang di SSCASN sebelum mendaftar."
    >
      <Icon name="timer" size={14} />
      <span>
        Pendaftaran ditutup {close}
        {tail}
      </span>
      <span className="visually-hidden"> (tab baru)</span>
    </a>
  );
}
