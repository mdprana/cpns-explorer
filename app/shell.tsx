'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';

const NAV = [
  { href: '/', label: 'Cari formasi', match: (p: string) => p === '/' || p.startsWith('/formasi/') },
  { href: '/riwayat-2024', label: 'Riwayat 2024', match: (p: string) => p === '/riwayat-2024' },
  { href: '/about', label: 'Tentang', match: (p: string) => p === '/about' },
];

export function SiteHeader() {
  const pathname = usePathname();
  return (
    <header className="site-header">
      <nav aria-label="Navigasi utama">
        <Link href="/" className="brand">
          CPNS explorer
        </Link>
        <ul className="nav-list">
          {NAV.map((item) => {
            const active = item.match(pathname);
            return (
              <li key={item.href}>
                <Link href={item.href} aria-current={active ? 'page' : undefined}>
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <p>
        Situs informasional. Tidak berafiliasi dengan BKN atau instansi mana pun. Verifikasi selalu
        ke portal SSCASN resmi.
      </p>
      <p>
        Riwayat 2024 adalah catatan historis, bukan prediksi 2026. Situs ini tidak memberi angka
        prediksi kelulusan, peringkat, atau jaminan hasil.
      </p>
    </footer>
  );
}

export function PageShell({ title, lede, children }: { title: string; lede?: string; children: ReactNode }) {
  return (
    <>
      <SiteHeader />
      <main className="page">
        <h1>{title}</h1>
        {lede ? <p className="lede">{lede}</p> : null}
        {children}
      </main>
      <SiteFooter />
    </>
  );
}
