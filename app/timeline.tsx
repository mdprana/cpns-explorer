'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { formatTimelineTime, timelineState, TIMELINE_SOURCE, type TimelineData } from '../lib/timeline.ts';

const SELECTION_KEY = 'cpns-timeline-instansi';
export function Timeline({ compact = false }: { compact?: boolean }) {
  const [now, setNow] = useState<Date | null>(null);
  const [data, setData] = useState<TimelineData | null>(null);
  const [selected, setSelected] = useState('');
  const [failed, setFailed] = useState(false);
  const region = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let disposed = false;
    let controller: AbortController | null = null;
    let lastFetch = 0;
    const selection = () => { try { setSelected(localStorage.getItem(SELECTION_KEY) ?? ''); } catch { setSelected(''); } };
    const refresh = async (force = false) => {
      if (document.visibilityState === 'hidden') return;
      setNow(new Date());
      if (controller || Date.now() - lastFetch < (force ? 60000 : 900000)) return;
      lastFetch = Date.now();
      controller = new AbortController();
      const timeout = setTimeout(() => controller?.abort(), 15000);
      try {
        const response = await fetch('/data/timeline.json', { cache: 'no-store', signal: controller.signal });
        if (!response.ok) throw new Error('Jadwal tidak tersedia');
        const result: TimelineData = await response.json();
        if (!disposed) { setData(result); setFailed(false); }
      } catch { if (!disposed) setFailed(true); }
      finally { clearTimeout(timeout); controller = null; }
    };
    const wake = () => { selection(); void refresh(true); };
    let timer: ReturnType<typeof setTimeout> | undefined;
    const schedule = () => { timer = setTimeout(() => { if (disposed) return; void refresh(); schedule(); }, 60000 - (Date.now() % 60000) + 50); };
    selection();
    void refresh();
    schedule();
    window.addEventListener('focus', wake);
    window.addEventListener('storage', selection);
    document.addEventListener('visibilitychange', wake);
    return () => { disposed = true; controller?.abort(); clearTimeout(timer); window.removeEventListener('focus', wake); window.removeEventListener('storage', selection); document.removeEventListener('visibilitychange', wake); };
  }, []);
  const institution = data?.institutions.find((item) => item.id === selected);
  const state = now && institution ? timelineState(now, institution.stages) : null;
  const activeIds = state?.active.map((stage) => stage.id).join(',');
  useEffect(() => {
    const container = region.current;
    const active = container?.querySelector<HTMLElement>('[data-primary="true"]') ?? container?.querySelector<HTMLElement>('[data-active="true"]');
    if (container && active) container.scrollLeft = active.offsetLeft - container.offsetLeft;
  }, [activeIds, selected]);
  const summary = !selected ? 'Pilih instansi di Beranda untuk melihat jadwal' : !data ? (failed ? 'Jadwal BKN belum tersedia' : 'Memuat jadwal BKN') : !institution ? 'Instansi pilihan tidak tersedia, pilih kembali di Beranda' : state?.primary ? `${state.primary.name} sampai ${formatTimelineTime(state.primary.end)}` : state?.next ? `Tahap berikutnya: ${state.next.name}, ${formatTimelineTime(state.next.start)}` : 'Seluruh tahap instansi ini telah berakhir';
  const stale = failed || data?.stale;
  if (compact) return <p><Link href="/#jadwal-seleksi">{institution ? `${institution.name}: ` : ''}{summary}. Lihat jadwal instansi</Link> · WIB{stale ? ' · Pembaruan gagal atau data lama, periksa sumber BKN' : ''}</p>;
  return <section id="jadwal-seleksi" className="timeline-section" aria-labelledby="timeline-heading">
    <h2 id="timeline-heading">Jadwal seleksi per instansi</h2>
    <p>Jadwal CPNS dari <a href={TIMELINE_SOURCE}>API resmi BKN</a>, event 2026. Bukan gabungan jadwal nasional. Cakupan data saat ini: {data?.institutions.length ?? 'memuat'} instansi. Pengamatan awal terverifikasi hanya 22 instansi; sebagian nama tahap belum tersedia.</p>
    <label htmlFor="timeline-instansi">Instansi untuk jadwal seleksi</label>
    <select id="timeline-instansi" value={institution ? selected : ''} onChange={(event) => {
      const id = event.target.value;
      setSelected(id);
      try { if (id) localStorage.setItem(SELECTION_KEY, id); else localStorage.removeItem(SELECTION_KEY); } catch {}
    }}>
      <option value="">Pilih instansi</option>
      {data?.institutions.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
    </select>
    <p role="status">{summary}</p>
    {!data && <p>{failed ? 'Sumber BKN tidak tersedia. Belum ada data valid tersimpan; coba lagi nanti.' : 'Memuat sumber BKN…'}</p>}
    {stale && <p role="status">Pembaruan gagal atau data melewati interval pemeriksaan. Jadwal valid terakhir tetap ditampilkan; periksa pengumuman BKN.</p>}
    <p>Zona waktu Asia/Jakarta (WIB). Diperiksa terakhir: {data ? formatTimelineTime(new Date(Date.parse(data.lastChecked) + 7 * 3600000).toISOString()) : 'belum tersedia'}. Pembaruan konten berhasil terakhir: {data?.lastSuccessfulUpdate ? formatTimelineTime(new Date(Date.parse(data.lastSuccessfulUpdate) + 7 * 3600000).toISOString()) : 'belum tersedia'}. Revisi sumber: tidak diketahui. Tanggal revisi publikasi: tidak diketahui. Digest konten bukan tanggal revisi.</p>
    <p>Pemeriksaan sumber setiap 15 menit saat halaman aktif. <a href="https://www.bkn.go.id/?s=jadwal+2026">Periksa pengumuman dan revisi BKN</a> secara manual; tidak semua revisi pengumuman dipantau otomatis.</p>
    {institution && <>
      <p>{institution.name}: {institution.stages.length} tahap. Geser horizontal untuk melihat seluruh tahap.</p>
      <div className="timeline-scroll" ref={region} role="region" tabIndex={0} aria-label="Tahapan seleksi instansi, geser untuk melihat seluruh jadwal">
        <ol>{institution.stages.map((stage) => <li key={stage.id} data-active={state?.active.some((item) => item.id === stage.id) || undefined} data-primary={state?.primary?.id === stage.id || undefined}>
          <strong>{stage.order}. {stage.name}</strong><span><time dateTime={stage.start}>{formatTimelineTime(stage.start)}</time> sampai <time dateTime={stage.end}>{formatTimelineTime(stage.end)}</time></span>{state?.active.some((item) => item.id === stage.id) && <b>Berlangsung</b>}
        </li>)}</ol>
      </div>
    </>}
  </section>;
}
