'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useFeed } from './feed-provider.tsx';
import { BannerView, ErrorBox, number } from './components.ts';
import { levelGroup, levelOf, normalizeKey, sameLevel } from '../lib/text.ts';
import { distinctTokens, filterRows, type Filters } from '../lib/match.ts';
import { EMPTY, parseUrlState, serializeUrlState, type UrlState } from '../lib/urlstate.ts';

const BATCH = 25;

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

function Chip({ chip, active, onPick }: { chip: LevelChip; active: boolean; onPick: () => void }) {
  return (
    <li>
      <button type="button" className="chip" aria-pressed={active} onClick={onPick}>
        {chip.label}
        <span className="chip-count">{number(chip.count)}</span>
      </button>
    </li>
  );
}

function RelatedTags({ tags }: { tags: string[] }) {
  const [expanded, setExpanded] = useState(false);
  const visible = expanded ? tags : tags.slice(0, 2);
  const hiddenCount = tags.length - 2;
  return (
    <p className="result-meta">
      Mirip:
      {visible.map((t) => (
        <span className="tag related" key={t}>
          {t}
        </span>
      ))}
      {hiddenCount > 0 ? (
        <button
          type="button"
          className="tag related tag-more"
          aria-expanded={expanded}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setExpanded((open) => !open);
          }}
        >
          {expanded ? 'Lebih sedikit' : `+${hiddenCount} lainnya`}
        </button>
      ) : null}
    </p>
  );
}

export function SearchClient() {
  const { state, rows } = useFeed();
  const router = useRouter();
  const [text, setText] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [secondaryOpen, setSecondaryOpen] = useState(false);
  const [showSuggest, setShowSuggest] = useState(false);
  const [chipLevel, setChipLevel] = useState<string | null>(null);
  const [batch, setBatch] = useState<{ filters: Filters | null; count: number }>({ filters: null, count: BATCH });
  const [filters, setFilters] = useState({ instansi: '', jabatan: '', lokasi: '', jenis: '', age: '' });
  const firstRun = useRef(true);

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

  const url = useUrlState(knownInstansi, knownJenis);

  useEffect(() => {
    if (firstRun.current) {
      firstRun.current = false;
      setText(url.q);
      setChipLevel(url.level);
      setFilters({ instansi: url.instansi, jabatan: url.jabatan, lokasi: url.lokasi, jenis: url.jenis, age: url.age === null ? '' : String(url.age) });
      return;
    }
    setText(url.q);
    setChipLevel(url.level);
    setFilters({ instansi: url.instansi, jabatan: url.jabatan, lokasi: url.lokasi, jenis: url.jenis, age: url.age === null ? '' : String(url.age) });
  }, [url]);

  const writeUrl = useCallback(
    (next: UrlState) => {
      const qs = serializeUrlState(next);
      router.replace(qs ? `/?${qs}` : '/', { scroll: false });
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

  const hit = useMemo(() => (rows ? filterRows(rows, allFilters) : { exact: [], related: [], note: null }), [rows, allFilters]);

  const tokenList = useMemo(() => (rows ? distinctTokens(rows) : []), [rows]);

  const suggestions = useMemo(() => {
    if (tokenList.length === 0 || text.trim().length < 2) return [];
    const q = text.trim().toUpperCase();
    return tokenList.filter((t) => t.includes(q) && t !== q).slice(0, 8);
  }, [tokenList, text]);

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

  const visible = batch.filters === allFilters ? batch.count : BATCH;

  const totalExact = hit.exact.length;
  const totalSeats = hit.exact.reduce((s, h) => s + h.v.jumlah, 0);
  const shown = Math.min(visible, totalExact);
  const pageRows = hit.exact.slice(0, shown);
  const relatedRows = hit.related.slice(0, 20);

  const countText =
    totalSeats === totalExact
      ? `${number(totalExact)} formasi.`
      : `${number(totalExact)} formasi, ${number(totalSeats)} kebutuhan.`;
  const searchText = rows
    ? totalExact === 0
      ? 'Tidak ada formasi yang cocok.'
      : shown < totalExact
        ? `Menampilkan ${number(shown)} dari ${countText}`
        : countText
    : state.status === 'error'
      ? 'Data tidak dapat dimuat.'
      : 'Memuat data portal.';

  const hasFilter = text.trim() !== '' || chipLevel !== null || Object.values(filters).some((v) => v !== '');
  const activeFilterCount =
    (chipLevel !== null ? 1 : 0) + Object.values(filters).filter((v) => v !== '').length;

  const setFilter = (k: keyof typeof filters, v: string) => {
    setFilters((f) => ({ ...f, [k]: v }));
    const patch: Partial<UrlState> = { [k]: v } as Partial<UrlState>;
    if (k === 'age') patch.age = v === '' ? null : Number(v);
    push(patch);
  };

  const pickChip = (level: string) => {
    const next = chipLevel !== null && sameLevel(chipLevel, level) ? null : level;
    setChipLevel(next);
    push({ level: next });
  };

  const clearFilters = () => {
    setText('');
    setChipLevel(null);
    setFilters({ instansi: '', jabatan: '', lokasi: '', jenis: '', age: '' });
    setShowSuggest(false);
    setBatch({ filters: null, count: BATCH });
    writeUrl(EMPTY);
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

      <form className="searchbar" onSubmit={onSubmit} role="search" aria-label="Cari formasi">
        <div className="field search-field">
          <label htmlFor="q">Jurusan pendidikan</label>
          <div className="search-controls">
            <input
              id="q"
              name="q"
              type="search"
              value={text}
              maxLength={80}
              autoComplete="off"
              placeholder="Contoh: INFORMATIKA"
              onChange={(e) => {
                setText(e.target.value);
                setShowSuggest(true);
              }}
              onFocus={() => setShowSuggest(true)}
              onBlur={() => window.setTimeout(() => setShowSuggest(false), 120)}
            />
            <button type="submit" className="btn search-submit">
              Cari
            </button>
            <button
              type="button"
              className="btn btn-quiet secondary-toggle"
              aria-expanded={secondaryOpen}
              aria-controls="secondary-filters"
              onClick={() => setSecondaryOpen((o) => !o)}
            >
              {secondaryOpen
                ? 'Sembunyikan saringan'
                : `Tampilkan saringan${activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}`}
            </button>
          </div>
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
          <p className="hint" id="q-hint">
            Minimal 3 huruf. Menulis jenjang di depan teks, misalnya S-1 INFORMATIKA, membatasi hasil
            pada jenjang itu saja.
          </p>
        </div>

        <div
          className="secondary-filters"
          id="secondary-filters"
          data-open={secondaryOpen ? 'true' : 'false'}
        >
          <div className="field level-field">
            <div className="level-head">
              <span id="level-label" className="text-sm font-semibold">
                Jenjang
              </span>
              {hasFilter ? (
                <button type="button" className="btn btn-quiet" onClick={clearFilters}>
                  Hapus filter
                </button>
              ) : null}
            </div>
            <ul className="chips" aria-labelledby="level-label">
              {levelChips.map((chip) => (
                <Chip
                  key={chip.key}
                  chip={chip}
                  active={chipLevel !== null && sameLevel(chipLevel, chip.value)}
                  onPick={() => pickChip(chip.value)}
                />
              ))}
            </ul>
          </div>

          <button
            type="button"
            className="btn btn-quiet"
            aria-expanded={filtersOpen}
            aria-controls="filter-panel"
            onClick={() => setFiltersOpen((o) => !o)}
          >
            {filtersOpen ? 'Tutup saringan' : 'Saring lebih lanjut'}
          </button>

          <div className="filter-panel" id="filter-panel" hidden={!filtersOpen}>
            <div className="filter-grid">
              <div className="field">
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

              <div className="field">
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

              <div className="field">
                <label htmlFor="f-jabatan">Jabatan</label>
                <input
                  id="f-jabatan"
                  type="search"
                  value={filters.jabatan}
                  maxLength={80}
                  onChange={(e) => setFilter('jabatan', e.target.value)}
                />
              </div>

              <div className="field">
                <label htmlFor="f-lokasi">Lokasi</label>
                <input
                  id="f-lokasi"
                  type="search"
                  value={filters.lokasi}
                  maxLength={80}
                  onChange={(e) => setFilter('lokasi', e.target.value)}
                />
              </div>

              <div className="field">
                <label htmlFor="f-age">Usia (15 sampai 70)</label>
                <input
                  id="f-age"
                  type="number"
                  inputMode="numeric"
                  min={15}
                  max={70}
                  value={filters.age}
                  onChange={(e) => setFilter('age', e.target.value)}
                />
              </div>
            </div>
            {hit.note ? (
              <p className="hint" role="status">
                {hit.note}
              </p>
            ) : null}
          </div>
        </div>
      </form>

      <div className="result-toolbar">
        <p className="totals" id="result-count" aria-live="polite" role="status">
          {searchText}
        </p>
      </div>

      {state.status === 'ready' && rows && totalExact === 0 ? (
        <p className="hint">
          Tidak ada formasi yang cocok dengan saringan ini. Coba kata kunci lain atau longgarkan
          saringan instansi, lokasi, dan usia.
        </p>
      ) : null}

      {totalExact > 0 ? (
        <ul className="result-list">
          {pageRows.map(({ v, exact, related }) => (
            <li key={v.id}>
              <Link href={`/formasi/${v.id}`} className="result-card">
                <div className="result-head">
                  <h3>{v.jabatan}</h3>
                  <span className="result-cue">Lihat detail</span>
                </div>
                <p className="result-meta">
                  {v.instansi} · {v.jenis} · {number(v.jumlah)} kursi · usia {v.usiaMin} sampai {v.usiaMax} tahun
                </p>
                <p className="result-meta">
                  Lokasi: {v.lokasi.length > 3 ? `${v.lokasi.slice(0, 3).join(', ')}, dan ${v.lokasi.length - 3} lainnya` : v.lokasi.join(', ')}
                </p>
                {exact.length > 0 ? (
                  <p className="result-meta">
                    Cocok tepat:
                    {exact.map((t) => (
                      <span className="tag exact" key={t}>
                        {t}
                      </span>
                    ))}
                  </p>
                ) : null}
                {related.length > 0 ? (
                  <RelatedTags tags={related} />
                ) : null}
              </Link>
            </li>
          ))}
        </ul>
      ) : null}

      {visible < totalExact ? (
        <div className="load-more">
          <button
            type="button"
            className="btn btn-quiet"
            aria-describedby="result-count"
            onClick={() => setBatch({ filters: allFilters, count: visible + BATCH })}
          >
            Muat lebih banyak
          </button>
        </div>
      ) : null}

      {relatedRows.length > 0 ? (
        <details className="related">
          <summary>{number(hit.related.length)} nama jurusan mirip, bukan otomatis memenuhi syarat</summary>
          <p className="hint">
            Nama jurusan mirip, bukan otomatis memenuhi syarat. Cek ijazah dan PermenPAN/instansi.
          </p>
          <ul className="result-list">
            {relatedRows.map(({ v, related }) => (
              <li key={v.id}>
                <Link href={`/formasi/${v.id}`} className="result-card">
                  <div className="result-head">
                    <h3>{v.jabatan}</h3>
                    <span className="result-cue">Lihat detail</span>
                  </div>
                  <p className="result-meta">
                    {v.instansi} · {number(v.jumlah)} kursi
                  </p>
                  <p className="result-meta">
                    {related.map((t) => (
                      <span className="tag related" key={t}>
                        {t}
                      </span>
                    ))}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </>
  );
}
