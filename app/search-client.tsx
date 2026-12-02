'use client';

import Link from 'next/link';
import { useCallback, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useFeed } from './feed-provider.tsx';
import { CompareCheck } from './compare.tsx';
import { BannerView, ErrorBox, number } from './components.ts';
import { Icon } from './icons.tsx';
import { CountdownCard, jenjangLevels, gajiChip, InstansiTile } from './ui.tsx';
import { levelGroup, levelOf, normalizeKey, sameLevel } from '../lib/text.ts';
import { distinctTokens, filterRows, type Filters, type Hit } from '../lib/match.ts';
import {
  EMPTY, PAGE_SIZES, SORT_LABEL, SORTS, activeFilterCount, parseUrlState, serializeUrlState, type UrlState,
} from '../lib/urlstate.ts';
import { aggregate } from '../lib/aggregate.ts';
import { STATUSES, STATUS_LABEL, STATUS_RULE, statusCounts, statusMap, type Status } from '../lib/status.ts';
import { titleCaps } from '../lib/format.ts';
import { wita } from '../lib/banner.ts';
import { pageWindow, type PageWindow } from '../lib/paging.ts';
const STATUS_MAP = statusMap();
const TAB_NOTE = 'Formasi untuk beberapa jenjang dihitung di tiap tab, jadi jumlah semua tab bisa melebihi total.';
const SEG_OFF = 'Tidak ada formasi dengan status ini di hasil 2024 yang cocok.';

/** "N formasi, M kursi." or "N formasi." when seats equal the form count. */
function countText(formasi: number, kursi: number): string {
  return kursi === formasi ? `${number(formasi)} formasi.` : `${number(formasi)} formasi, ${number(kursi)} kursi.`;
}

type LevelChip = { key: string; label: string; value: string; count: number };

function useUrlState(instansi: Set<string>, jenis: Set<string>): UrlState {
  const params = useSearchParams();
  return useMemo(
    () => parseUrlState(new URLSearchParams(params.toString()), { instansi, jenis }),
    [params, instansi, jenis],
  );
}

function Banner() {
  const { banner } = useFeed();
  return <BannerView banner={banner} />;
}

function ErrorState() {
  const { state, retry } = useFeed();
  if (state.status !== 'error') return null;
  return <ErrorBox kind={state.error?.kind ?? 'decode'} onRetry={retry} />;
}

/** One honest line under the page heading: totals come from the feed, never invented. */
export function CariSubtitle() {
  const { rows, meta } = useFeed();
  if (!rows || !meta) return null;
const agg = aggregate(rows, 0);
  const jabatan = number(agg.jabatan);
  const kursi = number(agg.kursi);
  const instansi = number(agg.instansi);
  return (
    <p className="topbar-sub">
      {jabatan} jabatan · {kursi} kursi 2026 dari {instansi} instansi · data diambil {wita(meta.acquired_at)}
    </p>
  );
}

function RelatedTags({ tags }: { tags: string[] }) {
  const visible = tags.slice(0, 2);
  const hiddenCount = tags.length - visible.length;
  return (
    <div className="cell-match">
      <span className="hint">Mirip:</span>
      {visible.map((t) => (
        <span className="tag related" key={t}>
          {t}
        </span>
      ))}
      {hiddenCount > 0 ? <span className="hint">+{hiddenCount} lainnya</span> : null}
    </div>
  );
}

/** One result card. The whole card is the single link target; nothing nested inside it. */
function VacancyCard({ hit }: { hit: Hit }) {
  const v = hit.v;
  const levels = jenjangLevels(v);
  const gaji = gajiChip(v);
  const lokasi = v.lokasi[0] ?? '';
  const pendidikan = v.pendidikan.length > 0 ? v.pendidikan.join(' / ') : '';
  const status = STATUS_MAP.get(v.id);
  const hasRow3 = Boolean(status) || hit.related.length > 0 || hit.exact.length > 0;
  return (
    <li>
      <Link href={`/formasi/${v.id}`} className="vac-card">
        <div className="vac-row1">
          <InstansiTile instansi={v.instansi} />
          <span className="vac-head">
            <span className="vac-title">{titleCaps(v.jabatan)}</span>
            <span className="vac-meta">
              <Icon name="building" size={16} />
              <span className="vac-meta-text">{v.instansi}</span>
            </span>
          </span>
          <span className="vac-quota">
            <span className="vac-quota-n">{number(v.jumlah)}</span>
            <span className="vac-quota-l">kursi 2026</span>
          </span>
        </div>

        <div className="vac-chips">
          {levels.slice(0, 2).map((l) => (
            <span className="vac-chip" key={l}>
              {l}
            </span>
          ))}
          {gaji ? <span className="vac-chip">{gaji}</span> : null}
          <span className="vac-chip">
            {v.usiaMin}-{v.usiaMax} th
          </span>
          {lokasi ? (
            <span className="vac-chip" title={lokasi}>
              {lokasi}
            </span>
          ) : null}
        </div>

        {hasRow3 ? (
          <div className="vac-badges">
            {status ? (
              <span
                className={`vac-badge status-${status.status}`}
                title={`2024: ${number(status.peserta)} peserta SKD untuk ${number(status.formasi)} kursi`}
              >
                {STATUS_LABEL[status.status]}
              </span>
            ) : null}
            {hit.exact.length > 0 ? (
              <div className="cell-match">
                <span className="hint">Cocok:</span>
                {hit.exact.slice(0, 2).map((t) => (
                  <span className="tag" key={t} title={t}>
                    {t}
                  </span>
                ))}
                {hit.exact.length > 2 ? <span className="hint">+{hit.exact.length - 2} lainnya</span> : null}
              </div>
            ) : null}
            {hit.related.length > 0 ? <RelatedTags tags={hit.related} /> : null}
          </div>
        ) : null}

        <div className="vac-row4">
          {pendidikan ? (
            <p className="vac-edu" title={pendidikan}>
              {pendidikan}
            </p>
          ) : (
            <p className="vac-edu">Pendidikan tidak disebut portal.</p>
          )}
          <span className="vac-more">
            Lihat detail
            <Icon name="arrowRight" size={14} />
          </span>
        </div>
      </Link>
      <CompareCheck vacancy={v} />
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

export function SearchClient() {
  const { state, rows } = useFeed();
  const router = useRouter();
  const [text, setText] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [showSuggest, setShowSuggest] = useState(false);
  const [chipLevel, setChipLevel] = useState<string | null>(null);
  const [statusPick, setStatusPick] = useState<Status | null>(null);
  const [filters, setFilters] = useState({ instansi: '', jabatan: '', lokasi: '', jenis: '', age: '' });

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

  const allFilters: Filters = useMemo(
    () => ({
      q: text,
      level: chipLevel,
      instansi: filters.instansi,
      jabatan: filters.jabatan,
      lokasi: filters.lokasi,
      jenis: filters.jenis,
      age: filters.age === '' ? null : Number(filters.age),
    }),
    [text, chipLevel, filters],
  );

  const hit = useMemo(() => {
    const base = rows ? filterRows(rows, allFilters) : { exact: [], related: [], note: null };
    if (!statusPick) return base;
    const keep = (h: Hit) => STATUS_MAP.get(h.v.id)?.status === statusPick;
    return { ...base, exact: base.exact.filter(keep), related: base.related.filter(keep) };
  }, [rows, allFilters, statusPick]);

  const tokenList = useMemo(() => (rows ? distinctTokens(rows) : []), [rows]);

  const suggestions = useMemo(() => {
    if (tokenList.length === 0 || text.trim().length < 2) return [];
    const q = text.trim().toUpperCase();
    return tokenList.filter((t) => t.includes(q) && t !== q).slice(0, 8);
  }, [tokenList, text]);

  const totals = useMemo(() => (rows ? aggregate(rows, 0) : null), [rows]);
  const perStatus = useMemo(() => (rows ? statusCounts(rows.map((r) => r.id)) : null), [rows]);
  const matched = perStatus ? Object.values(perStatus).reduce((a, b) => a + b, 0) : 0;

  const levelChips = useMemo<LevelChip[]>(() => {
    if (!rows) return [];
    const groups = new Map<string, { label: string; values: Set<string>; count: number }>();
    for (const row of rows) {
      const seen = new Set<string>();
      for (const token of row.pendidikan) {
        const level = levelOf(normalizeKey(token));
        if (!level) continue;
        const group = levelGroup(level);
        let entry = groups.get(group.key);
        if (!entry) {
          entry = { label: group.label, values: new Set(), count: 0 };
          groups.set(group.key, entry);
        }
        entry.values.add(level);
        if (!seen.has(group.key)) {
          seen.add(group.key);
          entry.count++;
        }
      }
    }
    return [...groups.entries()]
      .map(([key, entry]) => ({ key, label: entry.label, value: [...entry.values].sort()[0], count: entry.count }))
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
  }, [rows]);

  const totalExact = hit.exact.length;
  const totalSeats = hit.exact.reduce((s, h) => s + h.v.jumlah, 0);
  const instansiCocok = useMemo(() => new Set(hit.exact.map((h) => h.v.instansi)).size, [hit]);

  const sorted = useMemo(() => {
    const list = [...hit.exact];
    if (url.sort === 'jabatan') {
      list.sort(
        (a, b) =>
          titleCaps(a.v.jabatan).localeCompare(titleCaps(b.v.jabatan), 'id') ||
          b.v.jumlah - a.v.jumlah ||
          a.v.instansi.localeCompare(b.v.instansi),
      );
    }
    return list;
  }, [hit.exact, url.sort]);

  const size = url.size;
  const pages = Math.max(1, Math.ceil(totalExact / size));
  const page = Math.min(url.page, pages);
  const from = totalExact === 0 ? 0 : (page - 1) * size + 1;
  const to = Math.min(page * size, totalExact);
  const pageRows = sorted.slice((page - 1) * size, page * size);
  const relatedRows = hit.related.slice(0, 20);

  const loaded = rows !== null && totals !== null;

  const searchText = rows
    ? totalExact === 0
      ? 'Tidak ada formasi yang cocok.'
      : `${countText(totalExact, totalSeats)}`
    : state.status === 'error'
      ? 'Data tidak dapat dimuat.'
      : 'Memuat data portal.';

  const activeFilters = activeFilterCount(url);
  const hasFilter = activeFilters > 0;

  const setFilter = (k: keyof typeof filters, v: string) => {
    setFilters((f) => ({ ...f, [k]: v }));
    const patch: Partial<UrlState> = { [k]: v } as Partial<UrlState>;
    if (k === 'age') patch.age = v === '' ? null : Number(v);
    push(patch);
  };

  const pickChip = (level: string | null) => {
    const next = level !== null && chipLevel !== null && sameLevel(chipLevel, level) ? null : level;
    setChipLevel(next);
    push({ level: next });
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
      <Banner />
      {state.status === 'error' ? <ErrorState /> : null}

      <div className="cari-tabs">
        <span className="cari-tab" aria-current="page">
          Formasi 2026
        </span>
        <Link className="cari-tab" href="/riwayat-2024">
          Formasi 2024
        </Link>
      </div>

      <div className="cari-grid">
        <aside className="cari-rail" aria-label="Filter formasi">
          <div className="rail-head">
            <h2 className="rail-title">Filter{activeFilters > 0 ? ` (${activeFilters})` : ''}</h2>
            <button
              type="button"
              className="btn btn-quiet rail-toggle"
              aria-expanded={filtersOpen}
              aria-controls="filter-rail"
              onClick={() => setFiltersOpen((o) => !o)}
            >
              <Icon name="sliders" size={16} />
              Filter
            </button>          </div>
          <div className="rail-body" id="filter-rail" data-open={filtersOpen ? 'true' : 'false'}>
            <div className="rail-field">
              <label htmlFor="f-instansi">Instansi</label>
              <select id="f-instansi" value={filters.instansi} onChange={(e) => setFilter('instansi', e.target.value)}>
                <option value="">Semua instansi</option>
                {[...knownInstansi].sort().map((i) => (
                  <option key={i} value={i}>
                    {i}
                  </option>
                ))}
              </select>
            </div>
            <div className="rail-field">
              <label htmlFor="f-level">Jenjang</label>
              <select
                id="f-level"
                value={chipLevel ?? ''}
                onChange={(e) => pickChip(e.target.value === '' ? null : e.target.value)}
              >
                <option value="">Semua jenjang</option>
                {levelChips.map((c) => (
                  <option key={c.key} value={c.value}>
                    {c.label} ({number(c.count)})
                  </option>
                ))}
              </select>
            </div>
            <div className="rail-field">
              <label htmlFor="f-lokasi">Lokasi</label>
              <select id="f-lokasi" value={filters.lokasi} onChange={(e) => setFilter('lokasi', e.target.value)}>
                <option value="">Semua lokasi</option>
                {knownLokasi.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
                {filters.lokasi && !knownLokasi.includes(filters.lokasi) ? (
                  <option value={filters.lokasi}>{filters.lokasi}</option>
                ) : null}
              </select>
            </div>
            <div className="rail-field">
              <label htmlFor="f-jenis">Jenis formasi</label>
              <select id="f-jenis" value={filters.jenis} onChange={(e) => setFilter('jenis', e.target.value)}>
                <option value="">Semua jenis</option>
                {[...knownJenis].sort().map((j) => (
                  <option key={j} value={j}>
                    {j}
                  </option>
                ))}
              </select>
            </div>
            <div className="rail-field">
              <label htmlFor="f-sort">Urutkan</label>
              <select
                id="f-sort"
                value={url.sort}
                onChange={(e) => push({ sort: e.target.value as UrlState['sort'] })}
              >
                {SORTS.map((s) => (
                  <option key={s} value={s}>
                    {SORT_LABEL[s]}
                  </option>
                ))}
              </select>
            </div>
            {hasFilter ? (
              <button type="button" className="rail-clear" onClick={clearFilters}>
                Hapus filter
              </button>
            ) : null}
            {hit.note ? (
              <p className="rail-note" role="status">
                {hit.note}
              </p>
            ) : null}
          </div>
        </aside>

        <div className="cari-main">
          <div>
            <form className="search-bar" onSubmit={onSubmit} role="search" aria-label="Cari formasi">
              <Icon name="search" size={18} />
              <label htmlFor="q" className="visually-hidden">
                Cari jabatan, jurusan, instansi
              </label>
              <input
                id="q"
                name="q"
                type="search"
                value={text}
                maxLength={80}
                autoComplete="off"
                aria-describedby="q-hint"
                placeholder="Cari jabatan, jurusan, instansi"
                onChange={(e) => {
                  setText(e.target.value);
                  setShowSuggest(true);
                }}
                onFocus={() => setShowSuggest(true)}
                onBlur={() => window.setTimeout(() => setShowSuggest(false), 120)}
              />
              <button type="submit" className="btn btn-primary">
                Cari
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
            <p className="search-hint" id="q-hint">
              Minimal 3 huruf.
            </p>
            {url.q ? (
              <div className="active-query">
                <span className="query-chip">
                  <span>Cari: {url.q}</span>
                  <button
                    type="button"
                    className="query-chip-clear"
                    aria-label={`Hapus kata kunci ${url.q}`}
                    onClick={() => {
                      setText('');
                      setShowSuggest(false);
                      push({ q: '' });
                    }}
                  >
                    <Icon name="close" size={14} />
                  </button>
                </span>
              </div>
            ) : null}
          </div>

          <div className="chips" role="group" aria-label="Jenjang pendidikan" title={TAB_NOTE}>
            <button type="button" className="chip" aria-pressed={chipLevel === null} onClick={() => pickChip(null)}>
              Semua
              {loaded ? <span className="count-chip">{number(totals.formasi)}</span> : null}
            </button>
            {levelChips.map((chip) => (
              <button
                key={chip.key}
                type="button"
                className="chip"
                aria-pressed={chipLevel !== null && sameLevel(chipLevel, chip.value)}
                onClick={() => pickChip(chip.value)}
              >
                {chip.label}
                <span className="count-chip" title={TAB_NOTE}>
                  {number(chip.count)}
                </span>
              </button>
            ))}
          </div>

          <div className="result-head">
            <p className="result-count" id="result-count" aria-live="polite" role="status">
              {searchText}
            </p>
            <div className="status-group" role="group" aria-label="Status riwayat 2024">
              <details className="status-help">
                <summary aria-label="Tentang Riwayat 2024" title="Tentang Riwayat 2024">
                  ?
                </summary>
                <p className="hint status-help-body">
                  Status hanya ada untuk {number(matched)} formasi yang cocok persis dengan data 2024 kami (jumlah peserta
                  SKD dibanding kursi 2024). {STATUS_RULE} Bukan prediksi 2026.
                </p>
              </details>
              <div className="seg">
                {STATUSES.map((s) => {
                  const n = perStatus?.[s] ?? 0;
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
            </div>
          </div>

          {state.status === 'ready' && rows && totalExact === 0 ? (
            <p className="empty">
              Tidak ada formasi yang cocok dengan filter ini. Coba kata kunci lain atau longgarkan filter instansi,
              lokasi, dan jenis formasi.
            </p>
          ) : null}

          {totalExact > 0 ? (
            <ul className="card-list">
              {pageRows.map((h) => (
                <VacancyCard key={h.v.id} hit={h} />
              ))}
            </ul>
          ) : null}

          {totalExact > 0 ? (
            <Pager
              page={page}
              pages={pages}
              total={totalExact}
              from={from}
              to={to}
              size={size}
              onPage={(p) => writeUrl({ ...url, page: p })}
              onSize={(n) => writeUrl({ ...url, size: n, page: 1 })}
            />
          ) : null}

          {relatedRows.length > 0 ? (
            <details className="related">
              <summary>{number(hit.related.length)} nama jurusan mirip, bukan otomatis memenuhi syarat</summary>
              <p className="hint">
                Nama jurusan mirip, bukan otomatis memenuhi syarat. Cek ijazah dan PermenPAN/instansi.
              </p>
              <ul className="related-list">
                {relatedRows.map((h) => (
                  <VacancyCard key={h.v.id} hit={h} />
                ))}
              </ul>
            </details>
          ) : null}

          {loaded ? (
            <p className="result-count">
              {number(instansiCocok)} instansi dari {number(totals.instansi)} memuat hasil ini ·{' '}
              {number(totalSeats)} kursi di hasil ini
            </p>
          ) : null}
        </div>

        <div className="cari-side">
          <CountdownCard />
          <section className="side-card" aria-labelledby="h-riwayat">
            <h2 className="side-card-head" id="h-riwayat">
              <span className="side-icon">
                <Icon name="history" size={18} />
              </span>
              Riwayat 2024
            </h2>
            {loaded ? (
              <p className="side-stat-copy">
                <strong>{number(matched)}</strong> dari <strong>{number(totals.formasi)}</strong> formasi punya riwayat
                pelamar 2024.
              </p>
            ) : (
              <p className="side-stat-copy">Memuat data portal.</p>
            )}
            <Link className="side-more" href="/riwayat-2024">
              Pelajari
              <Icon name="arrowRight" size={14} />
            </Link>
          </section>
        </div>
      </div>
    </>
  );
}
