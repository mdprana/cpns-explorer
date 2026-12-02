'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useFeed } from './feed-provider.tsx';
import { CompareCheck } from './compare.tsx';
import { ErrorBox, number } from './components.ts';
import { Icon } from './icons.tsx';
import { Chip, InstansiTile, gajiRange, jenjangChips, skbTone } from './ui.tsx';
import { SKB_UNOFFICIAL_NOTE, skbFor, skbStatusLabel, skbTypeOptions } from './skb.ts';
import { levelGroup, levelOf, normalizeKey } from '../lib/text.ts';
import {
  filterRows, matchEducation, matchWords, parseQuery, resolveChip, type Filters, type Hit,
} from '../lib/match.ts';
import {
  EMPTY, PAGE_SIZES, SORT_LABEL, SORTS, activeFilterCount, parseUrlState, serializeUrlState, type UrlState,
} from '../lib/urlstate.ts';
import { STATUSES, STATUS_LABEL, STATUS_RULE, statusMap, type Status } from '../lib/status.ts';
import { groupKey } from '../lib/formasi.ts';
import { titleCaps } from '../lib/format.ts';
import { wita } from '../lib/banner.ts';
import { pageWindow, type PageWindow } from '../lib/paging.ts';
import type { Vacancy } from '../lib/wire.ts';
const STATUS_MAP = statusMap();
const SKB_TYPES = skbTypeOptions();
const SEG_OFF = 'Tidak ada formasi dengan status ini di hasil 2024 yang cocok.';

function statusCountsOf(hits: Hit[]): Record<Status, number> {
  const out: Record<Status, number> = { kosong: 0, sepi: 0, longgar: 0, ketat: 0 };
  for (const h of hits) {
    const s = STATUS_MAP.get(h.v.id);
    if (s) out[s.status]++;
  }
  return out;
}

/** ponytail: extra filters persist only for this session; add to urlstate.ts when links must share them. */
const GAJI_BANDS = [
  { key: '', label: 'Semua gaji', lo: 0, hi: Infinity },
  { key: 'lt3', label: 'Di bawah Rp 3 jt', lo: 0, hi: 3_000_000 },
  { key: '3-5', label: 'Rp 3 – 5 jt', lo: 3_000_000, hi: 5_000_000 },
  { key: '5-7', label: 'Rp 5 – 7 jt', lo: 5_000_000, hi: 7_000_000 },
  { key: 'gte7', label: 'Rp 7 jt ke atas', lo: 7_000_000, hi: Infinity },
] as const;

type LevelChip = { key: string; label: string; value: string };
type Group = { key: string; rep: Vacancy; rows: Vacancy[]; seats: number; exact: string[]; related: string[] };
type Extra = { jurusan: string; gaji: string; skb: string };
const NO_EXTRA: Extra = { jurusan: '', gaji: '', skb: '' };

function useUrlState(instansi: Set<string>, jenis: Set<string>): UrlState {
  const params = useSearchParams();
  return useMemo(
    () => parseUrlState(new URLSearchParams(params.toString()), { instansi, jenis }),
    [params, instansi, jenis],
  );
}

function ErrorState() {
  const { state, retry } = useFeed();
  if (state.status !== 'error') return null;
  return <ErrorBox kind={state.error?.kind ?? 'decode'} onRetry={retry} />;
}

function groupHits(hits: Hit[]): Group[] {
  const map = new Map<string, Group>();
  for (const h of hits) {
    const key = groupKey(h.v);
    let g = map.get(key);
    if (!g) {
      g = { key, rep: h.v, rows: [], seats: 0, exact: [], related: [] };
      map.set(key, g);
    }
    g.rows.push(h.v);
    g.seats += h.v.jumlah;
    if (h.v.jumlah > g.rep.jumlah) g.rep = h.v;
    for (const t of h.exact) if (!g.exact.includes(t)) g.exact.push(t);
    for (const t of h.related) if (!g.related.includes(t)) g.related.push(t);
  }
  return [...map.values()];
}

const levelBody = (t: string) => {
  const key = normalizeKey(t);
  const level = levelOf(key);
  return level ? key.slice(level.length).trim() : key;
};

function TagRow({ label, tags, query }: { label: string; tags: string[]; query: string }) {
  const want = normalizeKey(query);
  const shown = tags.filter((t) => levelBody(t) !== want && normalizeKey(t) !== want);
  if (shown.length === 0) return null;
  const visible = shown.slice(0, 2);
  return (
    <div className="vac-tags">
      <span className="hint">{label}</span>
      {visible.map((t) => (
        <span className="tag-s" key={t} title={t}>
          {t}
        </span>
      ))}
      {shown.length > visible.length ? <span className="hint">+{shown.length - visible.length}</span> : null}
    </div>
  );
}

const JURUSAN_BUDGET = 110;

/** Items that fit the card's character budget (at least one); the rest become "+N lagi". */
function fitJurusan(list: string[]): string[] {
  const out: string[] = [];
  let used = 0;
  for (const t of list) {
    if (out.length > 0 && used + t.length + 3 > JURUSAN_BUDGET) break;
    out.push(t);
    used += t.length + 3;
  }
  return out;
}

/** One jabatan card (all placements of that jabatan in the result). Link and compare toggle are separate controls. */
function VacancyCard({ group, query }: { group: Group; query: string }) {
  const v = group.rep;
  const levels = jenjangChips(group.rows);
  const gaji = gajiRange(group.rows);
  const usiaMin = Math.min(...group.rows.map((r) => r.usiaMin));
  const usiaMax = Math.max(...group.rows.map((r) => r.usiaMax));
  const status = STATUS_MAP.get(v.id);
  const skb = skbFor(v.instansi);
  const jurusan = [...new Set(group.rows.flatMap((r) => r.pendidikan))];
  const shownJurusan = fitJurusan(jurusan);
  const more = jurusan.length - shownJurusan.length;
  return (
    <li className="vac-li">
      <article className="vac-card" aria-label={`${titleCaps(v.jabatan)}, ${v.instansi}`}>
        <div className="vac-row1">
          <InstansiTile instansi={v.instansi} size={44} />
          <p className="vac-meta">{v.instansi}</p>
          <p className="vac-quota">
            <span className="vac-quota-n">{number(group.seats)}</span>
            <span className="vac-quota-l">kuota 2026</span>
          </p>
        </div>
        <h3 className="vac-title">{titleCaps(v.jabatan)}</h3>

        <div className="vac-chips">
          {levels.map((l) => (
            <Chip key={l.label} tone={l.tone}>
              {l.label}
            </Chip>
          ))}
          {gaji ? <Chip tone="green">{gaji}</Chip> : null}
          <Chip tone="neutral">
            {usiaMin}-{usiaMax} th
          </Chip>
          {status ? (
            <span
              className={`vac-badge status-${status.status}`}
              title={`2024: ${number(status.peserta)} peserta SKD untuk ${number(status.formasi)} kursi`}
            >
              {STATUS_LABEL[status.status]}
            </span>
          ) : null}
        </div>

        <p className="vac-place">{number(group.rows.length)} penempatan</p>

        <div className="vac-chips">
          {skb.types.map((t) => (
            <Chip key={t} tone={skbTone(t)}>
              {t}
            </Chip>
          ))}
          <Chip
            tone={skb.status === 'belum-resmi' ? 'amber' : skb.status === 'resmi' ? 'green' : 'neutral'}
            title={skb.status === 'belum-resmi' ? SKB_UNOFFICIAL_NOTE : skb.status === 'resmi' ? `Sumber: ${skb.source}` : undefined}
          >
            {skbStatusLabel(skb.status)}
          </Chip>
        </div>

        {jurusan.length > 0 ? (
          <div className="vac-edu-wrap" title={jurusan.join(' / ')}>
            <p className="vac-edu">{shownJurusan.join(' / ')}</p>
            {more > 0 ? <p className="vac-edu-more">+{number(more)} lagi</p> : null}
          </div>
        ) : (
          <p className="vac-edu">Pendidikan tidak disebut portal.</p>
        )}

        <TagRow label="Cocok:" tags={group.exact} query={query} />
        <TagRow label="Mirip:" tags={group.related} query={query} />

        <div className="vac-actions">
          <Link
            href={`/formasi/${v.id}`}
            className="btn btn-sm"
            aria-label={`Lihat detail ${titleCaps(v.jabatan)}, ${v.instansi}`}
          >
            Lihat detail
            <Icon name="arrowRight" size={14} />
          </Link>
          <CompareCheck groupKey={group.key} label={`${titleCaps(v.jabatan)}, ${v.instansi}`} />
        </div>
      </article>
    </li>
  );
}

function Pager({
  page,
  pages,
  total,
  from,
  to,
  size,
  onPage,
  onSize,
}: {
  page: number;
  pages: number;
  total: number;
  from: number;
  to: number;
  size: number;
  onPage: (p: number) => void;
  onSize: (n: number) => void;
}) {
  const win: PageWindow = pageWindow(page, pages);
  return (
    <div className="pager">
      <p className="pager-info" role="status" aria-live="polite">
        Menampilkan {number(from)}-{number(to)} dari {number(total)} jabatan
      </p>
      <div className="pager-size" role="group" aria-label="Jumlah per halaman">
        <span className="pager-size-label">Per halaman</span>
        {PAGE_SIZES.map((n) => (
          <button
            key={n}
            type="button"
            className="pager-chip"
            aria-pressed={size === n}
            onClick={() => onSize(n)}
          >
            {number(n)}
          </button>
        ))}
      </div>
      <nav className="pager-nav" aria-label="Navigasi halaman">
        <button
          type="button"
          className="pager-btn"
          aria-label="Halaman sebelumnya"
          aria-disabled={page <= 1}
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
        >
          <Icon name="chevronLeft" size={16} />
        </button>
        {win.start > 1 ? (
          <>
            <button type="button" className="pager-btn" aria-label="Halaman 1" onClick={() => onPage(1)}>
              1
            </button>
            {win.start > 2 ? <span className="pager-gap">…</span> : null}
          </>
        ) : null}
        {win.pages.map((p) => (
          <button
            key={p}
            type="button"
            className="pager-btn"
            aria-current={p === page ? 'page' : undefined}
            aria-label={`Halaman ${p}`}
            onClick={() => onPage(p)}
          >
            {number(p)}
          </button>
        ))}
        {win.end < pages ? (
          <>
            {win.end < pages - 1 ? <span className="pager-gap">…</span> : null}
            <button type="button" className="pager-btn" aria-label={`Halaman ${pages}`} onClick={() => onPage(pages)}>
              {number(pages)}
            </button>
          </>
        ) : null}
        <button
          type="button"
          className="pager-btn"
          aria-label="Halaman berikutnya"
          aria-disabled={page >= pages}
          disabled={page >= pages}
          onClick={() => onPage(page + 1)}
        >
          <Icon name="chevronRight" size={16} />
        </button>
      </nav>
    </div>
  );
}

function Select({
  id, label, value, onChange, children,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  children: React.ReactNode;
}) {
  return (
    <div className="fsel">
      <label htmlFor={id}>{label}</label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)}>
        {children}
      </select>
    </div>
  );
}

function matchesExtra(v: Vacancy, x: Extra): boolean {
  if (x.jurusan && !matchWords(v.pendidikan.join(' '), x.jurusan)) return false;
  if (x.gaji) {
    const band = GAJI_BANDS.find((b) => b.key === x.gaji);
    if (band && (v.gajiMin === null || v.gajiMin < band.lo || v.gajiMin >= band.hi)) return false;
  }
  if (x.skb) {
    const k = skbFor(v.instansi);
    if (x.skb === '__none') return k.types.length === 0;
    if (!k.types.includes(x.skb)) return false;
  }
  return true;
}

export function SearchClient() {
  const { state, rows, meta } = useFeed();
  const router = useRouter();
  const [text, setText] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLDivElement>(null);
  const wasOpen = useRef(false);

  useEffect(() => {
    if (filtersOpen) {
      wasOpen.current = true;
      drawerRef.current?.focus();
      const onKey = (e: KeyboardEvent) => {
        if (e.key === 'Escape') setFiltersOpen(false);
      };
      const mq = window.matchMedia('(min-width: 1024px)');
      const onMq = () => {
        if (mq.matches) setFiltersOpen(false);
      };
      document.addEventListener('keydown', onKey);
      mq.addEventListener('change', onMq);
      return () => {
        document.removeEventListener('keydown', onKey);
        mq.removeEventListener('change', onMq);
      };
    }
    if (wasOpen.current) {
      wasOpen.current = false;
      toggleRef.current?.focus();
    }
  }, [filtersOpen]);
  const [showSuggest, setShowSuggest] = useState(false);
  const [chipLevel, setChipLevel] = useState<string | null>(null);
  const [statusPick, setStatusPick] = useState<Status | null>(null);
  const [filters, setFilters] = useState({ instansi: '', jabatan: '', lokasi: '', jenis: '', age: '' });
  const [extra, setExtra] = useState<Extra>(NO_EXTRA);
  const [extraReady, setExtraReady] = useState(false);

  useEffect(() => {
    try {
      const value: unknown = JSON.parse(sessionStorage.getItem('cpns-search-extra-v1') ?? 'null');
      if (value && typeof value === 'object' && !Array.isArray(value)) {
        const data = value as Record<string, unknown>;
        const valid = (v: unknown): v is string => typeof v === 'string' && v.length <= 80;
        const jurusan = valid(data.jurusan) ? data.jurusan : '';
        const gaji = valid(data.gaji) && GAJI_BANDS.some((band) => band.key === data.gaji) ? data.gaji : '';
        const skb = valid(data.skb) && (data.skb === '' || data.skb === '__none' || SKB_TYPES.includes(data.skb)) ? data.skb : '';
        Promise.resolve().then(() => { setExtra({ jurusan, gaji, skb }); setExtraReady(true); });
        return;
      }
    } catch {}
    Promise.resolve().then(() => setExtraReady(true));
  }, []);

  useEffect(() => {
    if (!extraReady) return;
    try { sessionStorage.setItem('cpns-search-extra-v1', JSON.stringify(extra)); } catch {}
  }, [extra, extraReady]);

  const knownInstansi = useMemo(() => {
    const s = new Set<string>();
    if (rows) for (const v of rows) s.add(v.instansi);
    return s;
  }, [rows]);

  const knownJenis = useMemo(() => {
    const s = new Set<string>();
    if (rows) for (const v of rows) s.add(v.jenis);
    return s;
  }, [rows]);

  const knownLokasi = useMemo(() => {
    const s = new Set<string>();
    if (rows) for (const v of rows) for (const l of v.lokasi) s.add(l);
    return [...s].sort((a, b) => a.localeCompare(b, 'id'));
  }, [rows]);

  const jurusanList = useMemo(() => {
    const s = new Set<string>();
    if (rows) for (const v of rows) for (const t of v.pendidikan) s.add(t);
    return [...s].sort();
  }, [rows]);

  const url = useUrlState(knownInstansi, knownJenis);

  const [syncedUrl, setSyncedUrl] = useState<UrlState | null>(null);
  if (syncedUrl !== url) {
    setSyncedUrl(url);
    setText(url.q);
    setChipLevel(url.level);
    setStatusPick(url.status);
    setFilters({ instansi: url.instansi, jabatan: url.jabatan, lokasi: url.lokasi, jenis: url.jenis, age: url.age === null ? '' : String(url.age) });
  }

  const writeUrl = useCallback(
    (next: UrlState) => {
      const qs = serializeUrlState(next);
      router.replace(qs ? `/cari?${qs}` : '/cari', { scroll: false });
    },
    [router],
  );

  const push = useCallback(
    (patch: Partial<UrlState>) => {
      writeUrl({ ...url, page: 1, ...patch });
    },
    [url, writeUrl],
  );

  const baseFilters: Filters = useMemo(
    () => ({
      q: '',
      level: chipLevel,
      instansi: filters.instansi,
      jabatan: filters.jabatan,
      lokasi: filters.lokasi,
      jenis: filters.jenis,
      age: filters.age === '' ? null : Number(filters.age),
    }),
    [chipLevel, filters],
  );

  const query = useMemo(() => parseQuery(text), [text]);

  const searched = useMemo(() => {
    if (!rows) return { exact: [] as Hit[], related: [] as Hit[], note: null as string | null };
    const base = filterRows(rows, baseFilters).exact.filter((h) => matchesExtra(h.v, extra));
    if (!query.ok) return { exact: base, related: [], note: null };
    const { level, note } = resolveChip(query, chipLevel);
    const exact: Hit[] = [];
    const related: Hit[] = [];
    for (const h of base) {
      const v = h.v;
      const gaji = v.gajiMin === null || v.gajiMax === null ? '' : `${v.gajiMin} ${v.gajiMax} ${v.gajiMin / 1_000_000} jt`;
      const m = matchEducation(v, query, level);
      if (m.exact.length) exact.push({ v, ...m });
      else if (matchWords(`${v.jabatan} ${v.instansi} ${gaji}`, text)) exact.push({ v, exact: [], related: [] });
      else if (m.related.length) related.push({ v, ...m });
    }
    return { exact, related, note };
  }, [rows, baseFilters, extra, query, chipLevel, text]);

  const tokenList = useMemo(() => jurusanList, [jurusanList]);

  const suggestions = useMemo(() => {
    if (tokenList.length === 0 || text.trim().length < 2) return [];
    const q = text.trim().toUpperCase();
    return tokenList.filter((t) => t.includes(q) && t !== q).slice(0, 8);
  }, [tokenList, text]);

  const perStatus = useMemo(() => statusCountsOf(searched.exact), [searched.exact]);

  const levelChips = useMemo<LevelChip[]>(() => {
    if (!rows) return [];
    const groups = new Map<string, { label: string; values: Set<string> }>();
    for (const row of rows) {
      for (const token of row.pendidikan) {
        const level = levelOf(normalizeKey(token));
        if (!level) continue;
        const group = levelGroup(level);
        const entry = groups.get(group.key) ?? { label: group.label, values: new Set<string>() };
        entry.values.add(level);
        groups.set(group.key, entry);
      }
    }
    return [...groups.entries()]
      .map(([key, entry]) => ({ key, label: entry.label, value: [...entry.values].sort()[0] }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [rows]);

  const groups = useMemo(() => {
    const list = groupHits(searched.exact.filter((h) => !statusPick || STATUS_MAP.get(h.v.id)?.status === statusPick));
    if (url.sort === 'jabatan') {
      list.sort((a, b) => titleCaps(a.rep.jabatan).localeCompare(titleCaps(b.rep.jabatan), 'id') || b.seats - a.seats);
    } else {
      list.sort((a, b) => b.seats - a.seats || a.rep.instansi.localeCompare(b.rep.instansi) || a.rep.jabatan.localeCompare(b.rep.jabatan));
    }
    return list;
  }, [searched.exact, statusPick, url.sort]);

  const relatedGroups = useMemo(
    () => groupHits(statusPick ? searched.related.filter((h) => STATUS_MAP.get(h.v.id)?.status === statusPick) : searched.related),
    [searched.related, statusPick],
  );

  const totalSeats = groups.reduce((s, g) => s + g.seats, 0);
  const instansiCount = new Set(groups.map((g) => g.rep.instansi)).size;
  const total = groups.length;
  const size = url.size;
  const pages = Math.max(1, Math.ceil(total / size));
  const page = Math.min(url.page, pages);
  const from = total === 0 ? 0 : (page - 1) * size + 1;
  const to = Math.min(page * size, total);
  const pageRows = groups.slice((page - 1) * size, page * size);

  const extraCount = (extra.jurusan ? 1 : 0) + (extra.gaji ? 1 : 0) + (extra.skb ? 1 : 0);
  const activeFilters = activeFilterCount(url) + extraCount;
  const hasFilter = activeFilters > 0 || text !== '';

  const summary = rows
    ? (
      <>
        {`${number(total)} jabatan · ${number(totalSeats)} kursi 2026 dari ${number(instansiCount)} instansi`}
        {meta ? (
          <>
            {' · '}
            <span className="data-stamp">data per {wita(meta.acquired_at)}</span>
          </>
        ) : null}
        {meta && meta.invalid_rows > 0 ? ` · ${number(meta.invalid_rows)} formasi disembunyikan (data tidak lengkap di portal)` : ''}
      </>
    )
    : state.status === 'error'
      ? 'Data tidak dapat dimuat.'
      : 'Memuat data portal.';

  const setFilter = (k: keyof typeof filters, v: string) => {
    setFilters((f) => ({ ...f, [k]: v }));
    const patch: Partial<UrlState> = { [k]: v } as Partial<UrlState>;
    if (k === 'age') patch.age = v === '' ? null : Number(v);
    push(patch);
  };

  const setExtraField = (k: keyof Extra, v: string) => {
    setExtra((x) => ({ ...x, [k]: v }));
    if (url.page !== 1) push({});
  };

  const pickChip = (level: string | null) => {
    setChipLevel(level);
    push({ level });
  };

  const pickStatus = (s: Status | null) => {
    const next = s !== null && statusPick === s ? null : s;
    setStatusPick(next);
    push({ status: next });
  };

  const clearFilters = () => {
    setText('');
    setChipLevel(null);
    setStatusPick(null);
    setExtra(NO_EXTRA);
    setFilters({ instansi: '', jabatan: '', lokasi: '', jenis: '', age: '' });
    setShowSuggest(false);
    writeUrl({ ...EMPTY, sort: url.sort, size: url.size });
  };

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setShowSuggest(false);
    push({ q: text.trim() });
  };

  return (
    <>
      {state.status === 'error' ? <ErrorState /> : null}

      <div className="cari-layout">
        <aside className="fbar-rail" aria-label="Filter">
          {filtersOpen ? <div className="scrim fbar-scrim" onClick={() => setFiltersOpen(false)} aria-hidden="true" /> : null}
          <div
            className="fbar-fields"
            id="fbar-fields"
            data-open={filtersOpen ? 'true' : 'false'}
            role={filtersOpen ? 'dialog' : undefined}
            aria-modal={filtersOpen ? true : undefined}
            aria-label="Filter formasi"
            tabIndex={-1}
            ref={drawerRef}
          >
            <div className="fbar-drawer-head">
              <h2>Filter{activeFilters > 0 ? ` (${activeFilters})` : ''}</h2>
              <button type="button" className="icon-btn" aria-label="Tutup filter" onClick={() => setFiltersOpen(false)}>
                <Icon name="close" size={18} />
              </button>
            </div>
            <div className="fbar-stack">
              <Select id="f-instansi" label="Instansi" value={filters.instansi} onChange={(v) => setFilter('instansi', v)}>
                <option value="">Semua instansi</option>
                {[...knownInstansi].sort().map((i) => (
                  <option key={i} value={i}>
                    {i}
                  </option>
                ))}
              </Select>
              <Select id="f-level" label="Pendidikan" value={chipLevel ?? ''} onChange={(v) => pickChip(v === '' ? null : v)}>
                <option value="">Semua jenjang</option>
                {levelChips.map((c) => (
                  <option key={c.key} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </Select>
              <div className="fsel">
                <label htmlFor="f-jurusan">Jurusan</label>
                <input
                  id="f-jurusan"
                  list="jurusan-list"
                  value={extra.jurusan}
                  maxLength={80}
                  placeholder="Semua jurusan"
                  autoComplete="off"
                  onChange={(e) => setExtraField('jurusan', e.target.value)}
                />
                <datalist id="jurusan-list">
                  {jurusanList.slice(0, 400).map((t) => (
                    <option key={t} value={t} />
                  ))}
                </datalist>
              </div>
              <Select id="f-gaji" label="Penghasilan" value={extra.gaji} onChange={(v) => setExtraField('gaji', v)}>
                {GAJI_BANDS.map((b) => (
                  <option key={b.key} value={b.key}>
                    {b.label}
                  </option>
                ))}
              </Select>
              <Select id="f-sort" label="Urutkan" value={url.sort} onChange={(v) => push({ sort: v as UrlState['sort'] })}>
                {SORTS.map((s) => (
                  <option key={s} value={s}>
                    {SORT_LABEL[s]}
                  </option>
                ))}
              </Select>
              <Select id="f-skb" label="Jenis SKB" value={extra.skb} onChange={(v) => setExtraField('skb', v)}>
                <option value="">Semua jenis SKB</option>
                {SKB_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
                <option value="__none">Info SKB belum ada</option>
              </Select>
            </div>
            <details className="fbar-more">
              <summary>Filter lainnya</summary>
              <div className="fbar-stack">
                <Select id="f-lokasi" label="Lokasi" value={filters.lokasi} onChange={(v) => setFilter('lokasi', v)}>
                  <option value="">Semua lokasi</option>
                  {knownLokasi.map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
                  {filters.lokasi && !knownLokasi.includes(filters.lokasi) ? (
                    <option value={filters.lokasi}>{filters.lokasi}</option>
                  ) : null}
                </Select>
                <Select id="f-jenis" label="Jenis formasi" value={filters.jenis} onChange={(v) => setFilter('jenis', v)}>
                  <option value="">Semua jenis</option>
                  {[...knownJenis].sort().map((j) => (
                    <option key={j} value={j}>
                      {j}
                    </option>
                  ))}
                </Select>
              </div>
            </details>
            <div className="fbar-foot">
              {hasFilter ? (
                <button type="button" className="rail-clear" onClick={clearFilters}>
                  Hapus filter
                </button>
              ) : null}
              <button type="button" className="btn fbar-apply" onClick={() => setFiltersOpen(false)}>
                Lihat {number(total)} jabatan
              </button>
            </div>
          </div>
        </aside>
        <div className="cari-results">
          <section className="fbar" aria-label="Cari formasi">
          <div className="fbar-top">
          <div className="cari-tabs">
            <span className="cari-tab" aria-current="page">
              Formasi 2026
            </span>
            <Link className="cari-tab" href="/riwayat-2024">
              Formasi 2024
            </Link>
          </div>
          <form className="search-bar" onSubmit={onSubmit} role="search" aria-label="Cari formasi">
            <Icon name="search" size={18} />
            <label htmlFor="q" className="visually-hidden">
              Cari jabatan, jurusan, instansi, gaji
            </label>
            <input
              id="q"
              name="q"
              type="search"
              value={text}
              maxLength={80}
              autoComplete="off"
              aria-describedby="q-hint"
              placeholder="Cari jabatan, jurusan, instansi, gaji"
              onChange={(e) => {
                setText(e.target.value);
                setShowSuggest(true);
              }}
              onFocus={() => setShowSuggest(true)}
              onBlur={() => window.setTimeout(() => setShowSuggest(false), 120)}
            />
            <button type="submit" className="btn">
              Cari
            </button>
            <button
              type="button"
              ref={toggleRef}
              className="btn btn-secondary fbar-toggle"
              aria-expanded={filtersOpen}
              aria-controls="fbar-fields"
              onClick={() => setFiltersOpen(true)}
            >
              <Icon name="sliders" size={16} />
              Filter{activeFilters > 0 ? ` (${activeFilters})` : ''}
            </button>
            {showSuggest && suggestions.length > 0 ? (
              <ul className="autocomplete" aria-label="Saran jurusan">
                {suggestions.map((t) => (
                  <li key={t}>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        setText(t);
                        setShowSuggest(false);
                        push({ q: t });
                      }}
                    >
                      {t}
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </form>
          </div>
          <p className="visually-hidden" id="q-hint">
            Ketik minimal 3 huruf.
          </p>

          {searched.note ? (
            <p className="rail-note" role="status">
              {searched.note}
            </p>
          ) : null}
          </section>

        <div className="result-head">
          <p className="result-count" id="result-count" aria-live="polite" role="status">
            {summary}
          </p>
          <div className="status-group" role="group" aria-label="Status riwayat 2024">
            <div className="seg">
              {STATUSES.map((s) => {
                const n = perStatus[s];
                return (
                  <button
                    key={s}
                    type="button"
                    aria-disabled={n === 0 ? true : undefined}
                    aria-pressed={statusPick === s}
                    title={n === 0 ? SEG_OFF : undefined}
                    onClick={() => {
                      if (n > 0) pickStatus(s);
                    }}
                  >
                    {STATUS_LABEL[s]}
                    <span className="n">{number(n)}</span>
                  </button>
                );
              })}
            </div>
            <details className="status-help">
              <summary aria-label="Tentang Riwayat 2024" title="Tentang Riwayat 2024">
                ?
              </summary>
              <p className="hint status-help-body">
                Status hanya ada untuk formasi yang cocok persis dengan data 2024 kami (jumlah peserta SKD dibanding kursi
                2024), dihitung dari hasil pencarian saat ini. {STATUS_RULE} Bukan prediksi 2026.
              </p>
            </details>
          </div>
        </div>

        {state.status === 'ready' && rows && total === 0 ? (
          <p className="empty">
            Tidak ada formasi yang cocok dengan filter ini. Coba kata kunci lain atau longgarkan filter.
          </p>
        ) : null}

        {total > 0 ? (
          <ul className="card-list">
            {pageRows.map((g) => (
              <VacancyCard key={g.key} group={g} query={text} />
            ))}
          </ul>
        ) : null}

        {total > 0 ? (
          <Pager
            page={page}
            pages={pages}
            total={total}
            from={from}
            to={to}
            size={size}
            onPage={(p) => writeUrl({ ...url, page: p })}
            onSize={(n) => writeUrl({ ...url, size: n, page: 1 })}
          />
        ) : null}

        {relatedGroups.length > 0 ? (
          <details className="related">
            <summary>{number(relatedGroups.length)} jabatan dengan nama jurusan mirip, bukan otomatis memenuhi syarat</summary>
            <p className="hint">Nama jurusan mirip, bukan otomatis memenuhi syarat. Cek ijazah dan PermenPAN/instansi.</p>
            <ul className="card-list">
              {relatedGroups.slice(0, 20).map((g) => (
                <VacancyCard key={g.key} group={g} query={text} />
              ))}
            </ul>
          </details>
        ) : null}
        </div>
      </div>
    </>
  );
}
