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
    <div className="stat-card">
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
