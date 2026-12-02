'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { wita } from '../../lib/banner.ts';
import { titleCaps } from '../../lib/format.ts';
import { groupFormasi, summarizeGroup, type FormasiGroup } from '../../lib/formasi.ts';
import { lookupHistory, SOURCES } from '../../lib/history.ts';
import { statusFor } from '../../lib/status.ts';
import { ErrorBox, number } from '../components.ts';
import { useFeed } from '../feed-provider.tsx';
import { PageShell } from '../shell.tsx';
import { SKB_UNOFFICIAL_NOTE, skbFor, skbStatusLabel } from '../skb.ts';
import { Chip, InstansiTile, SkeletonRows, gajiRange, jenjangChips } from '../ui.tsx';

function History({ group }: { group: FormasiGroup }) {
  const found = new Map<string, { history: NonNullable<ReturnType<typeof lookupHistory>>; status: ReturnType<typeof statusFor> }>();
  for (const row of group.rows) {
    const history = lookupHistory(row.id);
    if (!history) continue;
    const status = statusFor(row.id);
    if (!found.has(history.id) || (!found.get(history.id)?.status && status)) found.set(history.id, { history, status });
  }
  const entries = [...found.values()];
  if (!entries.length) return 'Tidak tersedia di sumber kami';
  return <>{entries.slice(0, 2).map(({ history, status }) => {
    const source = SOURCES[history.source];
    return <div key={history.id}>{source.instansi}, {source.year}, {source.stage}, {source.population}{status ? <div>{number(status.peserta)} peserta / {number(status.formasi)} formasi</div> : null}</div>;
  })}{entries.length > 2 ? <div>+{number(entries.length - 2)} lagi</div> : null}<div className="hint">Bukan prediksi 2026</div></>;
}

export default function Bandingkan() {
  const { state, rows, meta, selected, remove, clear, retry } = useFeed();
  const [back, setBack] = useState('/cari');
  const backRef = useRef<HTMLAnchorElement>(null);
  const groups = useMemo(() => groupFormasi(rows ?? []).groups, [rows]);
  const chosen = selected.flatMap((key) => { const group = groups.get(key); return group ? [group] : []; });
  useEffect(() => {
    try {
      const value = sessionStorage.getItem('cpns-compare-return');
      if (!value || value.includes('\\') || !value.startsWith('/')) return;
      const url = new URL(value, location.origin);
      if (url.origin === location.origin && (url.pathname === '/cari' || url.pathname.startsWith('/formasi/'))) {
        Promise.resolve().then(() => setBack(url.pathname + url.search));
      }
    } catch {}
  }, []);
  const fields: [string, (group: FormasiGroup) => ReactNode][] = [
    ['Kuota 2026', (g) => `${number(summarizeGroup(g).seats)} kursi`],
    ['Penempatan', (g) => `${number(g.rows.length)} penempatan`],
    ['Jenjang', (g) => <div className="vac-chips">{jenjangChips(g.rows).map((chip) => <Chip key={chip.label} tone={chip.tone}>{chip.label}</Chip>)}</div>],
    ['Pendidikan', (g) => { const items = summarizeGroup(g).pendidikan; return items.length ? <span title={items.join(', ')}>{items.slice(0, 6).join(', ')}{items.length > 6 ? ` +${number(items.length - 6)} lagi` : null}</span> : 'Tidak disebut portal'; }],
    ['Penghasilan', (g) => { const range = gajiRange(g.rows); const unknown = summarizeGroup(g).gajiUnknown; return <>{range ?? 'Tidak disebut portal'}{range && unknown ? <div className="hint">{number(unknown)} penempatan tanpa info gaji</div> : null}</>; }],
    ['Usia', (g) => { const s = summarizeGroup(g); return `${s.usiaMin}–${s.usiaMax} tahun`; }],
    ['Jenis formasi', (g) => summarizeGroup(g).jenis.join(', ')],
    ['SKB 2026', (g) => { const skb = skbFor(g.instansi); return <>{skb.types.length ? `${skb.types.join(', ')} · ` : null}{skbStatusLabel(skb.status)}{skb.status === 'belum-resmi' ? <div className="hint">{SKB_UNOFFICIAL_NOTE}</div> : null}</>; }],
    ['Riwayat 2024', (g) => <History group={g} />],
    ['Sumber', () => meta ? `Portal SSCASN per ${wita(meta.acquired_at)}${meta.source === 'snapshot' ? ' (snapshot)' : ''}` : 'Tidak tersedia'],
  ];
  return <PageShell title="Perbandingan formasi" wide>
    <div className="cd-head"><Link ref={backRef} href={back}>Kembali ke daftar</Link><button type="button" className="tray-clear" onClick={() => { clear(); backRef.current?.focus(); }}>Hapus semua</button></div>
    {state.status === 'error' ? <ErrorBox kind={state.error?.kind ?? 'decode'} onRetry={retry} /> : state.status === 'loading' || !rows ? <SkeletonRows /> : chosen.length < 2 ? <p>Pilih minimal 2 formasi untuk membandingkan.</p> : <>
      <div className="compare-scroll" role="region" tabIndex={0} aria-label="Tabel perbandingan formasi, geser untuk melihat semua kolom">
        <table><caption className="visually-hidden">Perbandingan formasi terpilih</caption><thead><tr><th scope="col"><span className="visually-hidden">Informasi</span></th>{chosen.map((g) => <th scope="col" key={g.key}>
          <InstansiTile instansi={g.instansi} size={44} /><div>{titleCaps(g.jabatan)}</div><div>{g.instansi}</div><div>{g.jabatanKode}</div>
          <Link href={`/formasi/${encodeURIComponent(g.rows[0].id)}`}>Lihat detail</Link><br />
          <button type="button" className="cd-remove" aria-label={`Hapus ${g.jabatan}, ${g.instansi}`} onClick={() => { remove(g.key); backRef.current?.focus(); }}>Hapus</button>
        </th>)}</tr></thead><tbody>{fields.map(([label, render]) => <tr key={label}><th scope="row">{label}</th>{chosen.map((g) => <td key={g.key}>{render(g)}</td>)}</tr>)}</tbody></table>
      </div>
      <p className="hint">Seluruh penempatan, tidak mengikuti filter</p>
    </>}
  </PageShell>;
}
