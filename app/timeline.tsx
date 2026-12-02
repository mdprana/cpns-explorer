'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from './icons.tsx';
import { useFeed } from './feed-provider.tsx';
import { aggregate } from '../lib/aggregate.ts';
import { timelineState, TIMELINE_SOURCE, type Stage, type TimelineData } from '../lib/timeline.ts';

const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
/** WIB wall-clock text of a timestamp string already in WIB: "2 Des 2026, 19.12 WIB". */
function formatTimelineTime(value: string): string {
  return `${Number(value.slice(8, 10))} ${BULAN[Number(value.slice(5, 7)) - 1]} ${value.slice(0, 4)}, ${value.slice(11, 13)}.${value.slice(14, 16)} WIB`;
}

function dayCount(stage: Stage): number {
  const d = (v: string) => Date.parse(`${v.slice(0, 10)}T00:00:00Z`);
  return Math.round((d(stage.end) - d(stage.start)) / 86400000) + 1;
}
const SELECTION_KEY = 'cpns-timeline-instansi';
export function Timeline({ compact = false }: { compact?: boolean }) {
  return compact ? <TimelineLine /> : <TimelineFull />;
}
function TimelineLine() {
  return <p className="tl-line"><Icon name="calendar" size={14} /><strong className="tl-line-text">Jadwal BKN (WIB)</strong><Link href="/#jadwal-seleksi" className="tl-line-link">Lihat jadwal</Link></p>;
}
function TimelineFull() {
  const { rows } = useFeed();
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
  const defaultId = useMemo(() => {
    if (!data || data.institutions.length === 0) return '';
    const norm = (v: string) => v.trim().toLowerCase();
    const top = rows ? aggregate(rows, 0).perInstansi.map((i) => norm(i.name)) : [];
    for (const name of top) { const hit = data.institutions.find((item) => norm(item.name) === name); if (hit) return hit.id; }
    return data.institutions[0].id;
  }, [data, rows]);
  const chosen = data?.institutions.some((item) => item.id === selected) ? selected : defaultId;
  const institution = data?.institutions.find((item) => item.id === chosen);
  const state = now && institution ? timelineState(now, institution.stages) : null;
  const activeIds = state?.active.map((stage) => stage.id).join(',');
  useEffect(() => {
    const container = region.current;
    const active = container?.querySelector<HTMLElement>('[data-primary="true"]') ?? container?.querySelector<HTMLElement>('[data-active="true"]');
    if (container && active) container.scrollLeft = active.offsetLeft - container.offsetLeft;
  }, [activeIds, chosen]);
  const summary = !data ? (failed ? 'Jadwal BKN belum tersedia' : 'Memuat jadwal BKN') : !institution ? 'Pilih instansi di atas' : state?.primary ? `${state.primary.name} sampai ${formatTimelineTime(state.primary.end)}` : state?.next ? `Tahap berikutnya: ${state.next.name}, ${formatTimelineTime(state.next.start)}` : 'Seluruh tahap instansi ini telah berakhir';
  const stale = failed || data?.stale;
  const checked = data ? formatTimelineTime(new Date(Date.parse(data.lastChecked) + 7 * 3600000).toISOString()) : 'belum tersedia';
  return <section id="jadwal-seleksi" className="timeline-section" aria-labelledby="timeline-heading">
    <h2 id="timeline-heading">Jadwal seleksi per instansi</h2>
    <p className="tl-sub">Dari <a href={TIMELINE_SOURCE}>API resmi BKN</a>, event 2026, per instansi (bukan jadwal nasional). {data?.institutions.length ?? 'Memuat'} instansi. Zona waktu WIB. Diperiksa terakhir: {checked}.</p>
    <div className="fsel tl-select">
    <label htmlFor="timeline-instansi">Instansi untuk jadwal seleksi</label>
    <select id="timeline-instansi" value={institution ? chosen : ''} onChange={(event) => {
      const id = event.target.value;
      setSelected(id);
      try { localStorage.setItem(SELECTION_KEY, id); } catch {}
    }}>
      {!institution && <option value="">Pilih instansi</option>}
      {data?.institutions.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
    </select>
    </div>
    <p role="status" className="tl-summary">{summary}</p>
    {!data && <p>{failed ? 'Sumber BKN tidak tersedia. Belum ada data valid tersimpan; coba lagi nanti.' : 'Memuat sumber BKN…'}</p>}
    {stale && <p role="status" className="tl-warn">Pembaruan gagal atau data melewati interval pemeriksaan. Jadwal valid terakhir tetap ditampilkan; periksa pengumuman BKN.</p>}
    {institution && <>
      <p className="tl-sub">{institution.name}: {institution.stages.length} tahap. Geser ke samping untuk melihat seluruh tahap.</p>
      <div className="timeline-scroll" ref={region} role="region" tabIndex={0} aria-label="Tahapan seleksi instansi, geser untuk melihat seluruh jadwal">
        <ol>{institution.stages.map((stage, index) => {
          const active = state?.active.some((item) => item.id === stage.id);
          return <li key={stage.id} data-active={active || undefined} data-primary={state?.primary?.id === stage.id || undefined}>
            <span className="tl-num" aria-hidden="true">{index + 1}</span>
            <span className="tl-days">{dayCount(stage)} hari</span>
            <strong>{stage.name}</strong>
            <span className="tl-range"><time dateTime={stage.start}>{formatTimelineTime(stage.start)}</time> sampai <time dateTime={stage.end}>{formatTimelineTime(stage.end)}</time></span>
            {active && <b className="tl-active">Tahap aktif</b>}
          </li>;
        })}</ol>
      </div>
    </>}
    <p className="tl-foot">Sumber dicek tiap 15 menit saat halaman aktif; revisi pengumuman tidak semuanya dipantau. <a href="https://www.bkn.go.id/?s=jadwal+2026">Cek pengumuman BKN</a>.</p>
  </section>;
}
