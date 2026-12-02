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
export function InstansiTile({ instansi }: { instansi: string }) {
  const logo = getInstansiLogo(instansi);
  if (logo) {
    return (
      <span className="vac-tile vac-tile-logo" aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={logo} alt="" width={40} height={40} loading="lazy" />
      </span>
    );
  }
  return (
    <span className="vac-tile" aria-hidden="true">
      {initials(instansi)}
    </span>
  );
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

export function CountdownCard(): ReactNode {
  const days = useDaysLeft();
  const big = days === null ? '21 Des' : days < 0 ? 'Ditutup' : days === 0 ? 'Hari ini' : `${number(days)} hari`;
  return (
    <aside className="countdown-card" aria-label="Batas pendaftaran">
      <span className="countdown-icon">
        <Icon name="timer" size={20} />
      </span>
      <p className="countdown-label">Pendaftaran CPNS 2026 ditutup {CLOSE_LABEL}</p>
      <p className="countdown-big">{days !== null && days > 0 ? `${big} lagi` : big}</p>
      <p className="countdown-note">Tanggal menurut sumber portal. Cek ulang di SSCASN sebelum mendaftar.</p>
      <a className="countdown-link" href="https://sscasn.bkn.go.id" rel="noopener noreferrer">
        Buka portal SSCASN
        <Icon name="external" size={16} />
        <span className="visually-hidden"> (tab baru)</span>
      </a>
    </aside>
  );
}
