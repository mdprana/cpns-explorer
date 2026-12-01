'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Icon, LogoMark, Wordmark, type IconName } from './icons.tsx';
import { useFeed } from './feed-provider.tsx';
import { wita } from '../lib/banner.ts';

type NavItem = { href: string; label: string; icon: IconName; match: (p: string) => boolean };

const NAV: NavItem[] = [
  { href: '/', label: 'Beranda', icon: 'home', match: (p) => p === '/' },
  { href: '/cari', label: 'Cari formasi', icon: 'search', match: (p) => p.startsWith('/cari') || p.startsWith('/formasi/') },
  { href: '/statistik', label: 'Statistik', icon: 'chart', match: (p) => p === '/statistik' },
  { href: '/riwayat-2024', label: 'Riwayat 2024', icon: 'history', match: (p) => p === '/riwayat-2024' },
  { href: '/about', label: 'Tentang', icon: 'info', match: (p) => p === '/about' },
];

function DataCard() {
  const { state, meta, banner } = useFeed();
  const fresh = banner?.kind === 'fresh';
  const label =
    state.status === 'error'
      ? 'Data tidak dapat dimuat'
      : !meta
        ? 'Memuat data portal'
        : fresh
          ? 'Data segar'
          : banner?.kind === 'snapshot'
            ? 'Salinan tersimpan'
            : 'Data mulai basi';
  return (
    <div className="data-card" role="status">
      <p className="data-card-head">
        <span className={fresh ? 'dot dot-live' : 'dot dot-warn'} aria-hidden="true" />
        {label}
      </p>
      {meta ? <p className="data-card-note">{wita(meta.acquired_at)}</p> : null}
      <p className="data-card-foot">Tidak berafiliasi dengan BKN</p>
    </div>
  );
}

export function DashFooter() {
  return (
    <footer className="dash-footer">
      <p>
        Situs informasional. Tidak berafiliasi dengan BKN atau instansi mana pun. Verifikasi selalu ke portal SSCASN
        resmi.
      </p>
      <p>
        Riwayat 2024 adalah catatan historis, bukan prediksi 2026. Situs ini tidak memberi angka prediksi kelulusan,
        peringkat, atau jaminan hasil.
      </p>
    </footer>
  );
}

/**
 * `title` is the topbar heading, `subtitle` the one honest line under it. Each page renders
 * its own body content inside `children`.
 */
export function PageShell({
  title,
  subtitle,
  wide = false,
  headingInPage = false,
  topbarBack,
  children,
}: {
  title: string;
  subtitle?: ReactNode;
  wide?: boolean;
  headingInPage?: boolean;
  topbarBack?: { href: string; label: string };
  children: ReactNode;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      toggle.current?.focus();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <div className="app">
      <aside id="sidebar" className={open ? 'active' : undefined} aria-label="Menu situs">
        <Link href="/" className="brand" onClick={() => setOpen(false)} aria-label="CPNS Explorer, ke beranda">
          <LogoMark size={32} />
          <Wordmark />
        </Link>
        <nav aria-label="Navigasi utama">
          <ul className="nav-list">
            {NAV.map((item) => {
              const active = item.match(pathname);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="nav-item"
                    title={item.label}
                    aria-current={active ? 'page' : undefined}
                    onClick={() => setOpen(false)}
                  >
                    <Icon name={item.icon} size={16} />
                    <span className="nav-label">{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <DataCard />
      </aside>
      {open ? <div className="scrim" onClick={() => setOpen(false)} aria-hidden="true" /> : null}

      <div className="main">
        <header className="topbar">
          <button
            ref={toggle}
            type="button"
            className="icon-btn menu-btn"
            aria-label="Menu"
            aria-expanded={open}
            aria-controls="sidebar"
            onClick={() => setOpen((o) => !o)}
          >
            <Icon name={open ? 'close' : 'menu'} size={20} />
          </button>
          {topbarBack ? (
            <Link href={topbarBack.href} className="back-link topbar-back">
              <Icon name="arrowLeft" size={16} />
              {topbarBack.label}
            </Link>
          ) : null}
          {!headingInPage ? (
            <div className="topbar-text">
              <h1 className="topbar-title">{title}</h1>
              {subtitle}
            </div>
          ) : null}
          <span className="spacer" />
          <a
            className="btn btn-secondary portal-link"
            href="https://sscasn.bkn.go.id"
            rel="noopener noreferrer"
            aria-label="Portal SSCASN (tab baru)"
          >
            <Icon name="external" size={14} />
            <span className="portal-label">Portal SSCASN</span>
          </a>
        </header>
        <main className={wide ? 'page page-wide' : 'page'}>{children}</main>
        <DashFooter />
      </div>
    </div>
  );
}
