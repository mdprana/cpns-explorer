'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Icon, LogoMark, Wordmark, type IconName } from './icons.tsx';
import { useFeed } from './feed-provider.tsx';
import { wita } from '../lib/banner.ts';
import { CountdownPill } from './ui.tsx';

type NavItem = { href: string; label: string; icon: IconName; match: (p: string) => boolean };

const NAV: NavItem[] = [
  { href: '/', label: 'Beranda', icon: 'home', match: (p) => p === '/' },
  { href: '/cari', label: 'Cari formasi', icon: 'search', match: (p) => p.startsWith('/cari') || p.startsWith('/formasi/') },
  { href: '/statistik', label: 'Statistik', icon: 'chart', match: (p) => p === '/statistik' },
  { href: '/riwayat-2024', label: 'Riwayat 2024', icon: 'history', match: (p) => p === '/riwayat-2024' },
  { href: '/about', label: 'Tentang', icon: 'info', match: (p) => p === '/about' },
];

/** The one status bar: data date (WITA), feed-health note, registration deadline. */
function StatusBar({ dataDate, extra }: { dataDate: boolean; extra?: ReactNode }) {
  const { state, meta, banner } = useFeed();
  const fresh = banner?.kind === 'fresh';
  const label =
    state.status === 'error'
      ? 'Data tidak dapat dimuat'
      : !meta
        ? 'Memuat data portal'
        : dataDate
          ? `Data portal per ${wita(meta.acquired_at)}`
          : fresh
            ? 'Data portal terbaru'
            : 'Data portal tersimpan';
  const warn =
    state.status === 'error' || !banner || fresh
      ? null
      : banner.kind === 'snapshot'
        ? 'Salinan tersimpan. Server SSCASN BKN tidak merespons.'
        : 'Data mulai basi. Server SSCASN BKN tidak merespons.';
  const dotOnly = !dataDate && fresh && state.status !== 'error';
  const skipped = dataDate && meta && meta.invalid_rows > 0 ? `${meta.invalid_rows} formasi tidak ditampilkan (data tidak lengkap di portal).` : null;
  return (
    <div className="sbar" role="status">
      {dotOnly ? (
        <span className="sbar-item" title={label} aria-label={label} role="img">
          <span className="dot dot-live" aria-hidden="true" />
        </span>
      ) : (
        <span className="sbar-item">
          <span className={fresh ? 'dot dot-live' : 'dot dot-warn'} aria-hidden="true" />
          {label}
        </span>
      )}
      {warn ? <span className="sbar-item sbar-warn">{warn}</span> : null}
      {skipped ? <span className="sbar-item sbar-note" title={skipped}>{meta!.invalid_rows} formasi disembunyikan</span> : null}
      {extra}
      <span className="spacer" />
      <CountdownPill />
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
  dataDate = true,
  statusExtra,
  topbarBack,
  children,
}: {
  title: string;
  subtitle?: ReactNode;
  wide?: boolean;
  headingInPage?: boolean;
  dataDate?: boolean;
  statusExtra?: ReactNode;
  topbarBack?: { href: string; label: string };
  children: ReactNode;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    // Reads pre-paint DOM state after mount; must not run during render (hydration-safe).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCollapsed(document.documentElement.dataset.nav === 'collapsed');
  }, []);

  const toggleCollapsed = () => {
    const next = !collapsed;
    setCollapsed(next);
    if (next) document.documentElement.dataset.nav = 'collapsed';
    else delete document.documentElement.dataset.nav;
    try {
      localStorage.setItem('cpns-nav', next ? 'collapsed' : 'expanded');
    } catch {}
  };
  const collapseLabel = collapsed ? 'Perluas menu' : 'Minimalkan menu';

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
        <div className="brand-row">
          <Link href="/" className="brand" onClick={() => setOpen(false)} aria-label="CPNS Explorer, ke beranda">
            <LogoMark size={32} />
            <Wordmark />
          </Link>
          <button
            type="button"
            className="nav-collapse-btn"
            aria-label={collapseLabel}
            title={collapseLabel}
            aria-expanded={!collapsed}
            aria-controls="main-nav"
            onClick={toggleCollapsed}
          >
            <Icon name="panel" size={18} />
          </button>
        </div>
        <nav id="main-nav" aria-label="Navigasi utama">
          <ul className="nav-list">
            {NAV.map((item) => {
              const active = item.match(pathname);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="nav-item"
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
          <StatusBar dataDate={dataDate} extra={statusExtra} />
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
