'use client';

import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { useFeed } from './feed-provider.tsx';
import { gajiText } from './ui.tsx';
import { isSuppressed, lookupHistory, SOURCES } from '../lib/history.ts';
import type { Vacancy } from '../lib/wire.ts';

export function CompareCheck({ vacancy }: { vacancy: Vacancy }) {
  const { selected, toggle } = useFeed();
  const checked = selected.includes(vacancy.id);
  return <label className={`compare-check${checked ? ' selected' : ''}`}>
    <input type="checkbox" checked={checked} onChange={() => toggle(vacancy.id)} aria-label={`Bandingkan ${vacancy.instansi}, ${vacancy.jabatan}, ${vacancy.lokasi.join(', ')}`} />
    {checked ? 'Dipilih' : 'Bandingkan'}
  </label>;
}

export function Compare() {
  const { rows, selected, remove, clear, notice } = useFeed();
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const tray = useRef<HTMLDivElement>(null);
  const chosen = selected.flatMap((id) => { const row = rows?.find((v) => v.id === id); return row ? [row] : []; });
  useEffect(() => { if (selected.length === 0 && dialog.current?.open) dialog.current.close(); }, [selected]);
  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    const restoreFocus = () => {
      const target = opener.current;
      if (target?.isConnected && !target.disabled) target.focus();
      else (tray.current?.querySelector<HTMLButtonElement>('button:not(:disabled)') ?? tray.current)?.focus();
    };
    element.addEventListener('close', restoreFocus);
    return () => element.removeEventListener('close', restoreFocus);
  }, []);
  const fields: [string, (v: Vacancy) => React.ReactNode][] = [
    ['Instansi', (v) => v.instansi],
    ['Jabatan dan kode', (v) => `${v.jabatan} (${v.jabatanKode})`],
    ['Kebutuhan', (v) => `${v.jumlah} kursi`],
    ['Pendidikan', (v) => v.pendidikan.join(', ') || 'Tidak disebut portal'],
    ['Lokasi', (v) => v.lokasi.join(', ') || 'Tidak disebut portal'],
    ['Penghasilan portal', (v) => gajiText(v)],
    ['Usia', (v) => `${v.usiaMin} sampai ${v.usiaMax} tahun`],
    ['Jenis', (v) => v.jenis],
    ['Riwayat', (v) => { const history = lookupHistory(v.id); const source = history ? SOURCES[history.source] : null; return <>{source ? `${history!.source}: ${source.instansi}, ${source.year}, ${source.stage}, ${source.population}` : 'Tidak tersedia'} <Link href={`/formasi/${v.id}#riwayat-2024`}>Lihat riwayat</Link></>; }],
    ['Jumlah riwayat 2024', (v) => { const history = lookupHistory(v.id); return history ? Object.entries(history.counts).map(([key, value]) => <div key={key}>{key.replace(/_/g, ' ')}: {value}</div>) : 'Tidak tersedia'; }],
    ['Nilai riwayat 2024', (v) => { const history = lookupHistory(v.id); return history ? Object.entries(history.scores).map(([key, score]) => <div key={key}>{key.replace(/_/g, ' ')}: {isSuppressed(score) ? 'Disembunyikan' : `median ${score.median ?? 'tidak tersedia'}, minimum ${score.min ?? 'tidak tersedia'}, maksimum ${score.max ?? 'tidak tersedia'}`}</div>) : 'Tidak tersedia'; }],
    ['Nilai terakhir lolos 2024', (v) => { const history = lookupHistory(v.id); return history ? Object.entries(history.selected_min).map(([key, score]) => <div key={key}>{key.replace(/_/g, ' ')}: {isSuppressed(score) ? 'Disembunyikan' : score.value ?? 'Tidak tersedia'}</div>) : 'Tidak tersedia'; }],
    ['SKB/CAT 2026', () => 'Belum terverifikasi dari pengumuman resmi'],
    ['TOEFL 2026', () => 'Belum terverifikasi dari pengumuman resmi'],
  ];
  return <>
    <div ref={tray} className="compare-tray" aria-label="Pilihan perbandingan" tabIndex={-1}>
      <p role="status" aria-live="polite">{selected.length}/3 dipilih {notice}</p>
      {chosen.map((v) => <button type="button" key={v.id} onClick={() => remove(v.id)}>Hapus {v.jabatan}, {v.instansi}, {v.lokasi.join(', ')}</button>)}
      {selected.length > 0 && <button type="button" onClick={clear}>Hapus semua</button>}
      <button ref={opener} type="button" disabled={chosen.length < 2} onClick={() => dialog.current?.showModal()}>Bandingkan {chosen.length} formasi</button>
      {selected.length < 2 && <p>Pilih setidaknya 2 formasi untuk membandingkan.</p>}
    </div>
    <dialog ref={dialog} className="compare-dialog" aria-labelledby="compare-heading">
      <h2 id="compare-heading">Perbandingan formasi</h2>
      <button type="button" onClick={() => dialog.current?.close()}>Tutup</button>
      {chosen.length < 2 && <p>Pilih formasi lain untuk membandingkan.</p>}
      <p>Geser horizontal untuk melihat seluruh kolom.</p>
      <div className="compare-scroll" role="region" tabIndex={0} aria-label="Tabel perbandingan formasi, geser untuk melihat semua kolom">
        <table><caption>Perbandingan penempatan terpilih</caption><thead><tr><th scope="col">Informasi</th>{chosen.map((v) => <th scope="col" key={v.id}>{v.jabatan}<br /><button type="button" aria-label={`Hapus ${v.jabatan}, ${v.instansi}, ${v.lokasi.join(', ')}`} onClick={() => remove(v.id)}>Hapus</button></th>)}</tr></thead>
          <tbody>{fields.map(([label, render]) => <tr key={label}><th scope="row">{label}</th>{chosen.map((v) => <td key={v.id}>{render(v)}</td>)}</tr>)}</tbody>
        </table>
      </div>
    </dialog>
  </>;
}
