'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef } from 'react';
import { groupFormasi } from '../lib/formasi.ts';
import { titleCaps } from '../lib/format.ts';
import { useFeed } from './feed-provider.tsx';
import { Icon } from './icons.tsx';

export function CompareCheck({ groupKey, label, long = false }: { groupKey: string; label: string; long?: boolean }) {
  const { selected, toggle } = useFeed();
  const checked = selected.includes(groupKey);
  return <button type="button" className="btn-compare" aria-pressed={checked} aria-label={`Bandingkan ${label}`} onClick={() => toggle(groupKey)}>
    <Icon name={checked ? 'check' : 'list'} size={16} />
    {checked ? (long ? 'Dipilih, klik untuk batal' : 'Dipilih') : 'Bandingkan'}
  </button>;
}

export function Compare() {
  const { rows, selected, remove, clear, notice } = useFeed();
  const pathname = usePathname();
  const router = useRouter();
  const tray = useRef<HTMLDivElement>(null);
  const groups = useMemo(() => groupFormasi(rows ?? []).groups, [rows]);
  const chosen = selected.flatMap((key) => { const group = groups.get(key); return group ? [group] : []; });
  const hidden = selected.length === 0 || pathname === '/bandingkan';
  useEffect(() => {
    const element = tray.current;
    if (!element) return;
    const root = document.documentElement;
    const sync = () => root.style.setProperty('--tray-h', element.hidden ? '0px' : `${element.offsetHeight + 16}px`);
    sync();
    const observer = new ResizeObserver(sync);
    observer.observe(element);
    return () => { observer.disconnect(); root.style.removeProperty('--tray-h'); };
  }, [hidden, selected.length]);
  return <div ref={tray} className="compare-tray" aria-label="Pilihan perbandingan" tabIndex={-1} hidden={hidden}>
    <p className="tray-count" role="status" aria-live="polite"><strong>{selected.length}/3</strong> dipilih {notice}{selected.length === 1 ? <span className="tray-hint"> · pilih 1 lagi untuk membandingkan</span> : null}</p>
    <ul className="tray-items">{chosen.map((g) => <li key={g.key}><span className="tray-name" title={`${titleCaps(g.jabatan)}, ${g.instansi}`}>{titleCaps(g.jabatan)} · {g.instansi}</span><button type="button" className="tray-x" onClick={(event) => {
      const buttons = [...(tray.current?.querySelectorAll<HTMLButtonElement>('.tray-x') ?? [])];
      const index = buttons.indexOf(event.currentTarget);
      remove(g.key);
      (buttons[index + 1] ?? buttons[index - 1] ?? tray.current)?.focus();
    }} aria-label={`Hapus ${g.jabatan}, ${g.instansi}`}><Icon name="close" size={14} /></button></li>)}</ul>
    <button type="button" className="tray-clear" onClick={clear}>Hapus semua</button>
    <button type="button" className="btn" disabled={chosen.length < 2} onClick={() => {
      try { sessionStorage.setItem('cpns-compare-return', location.pathname + location.search); } catch {}
      router.push('/bandingkan');
    }}>Bandingkan {chosen.length} formasi</button>
  </div>;
}
