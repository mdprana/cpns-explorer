'use client';

import Link from 'next/link';
import { useCallback, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useFeed } from './feed-provider.tsx';
import { BannerView, ErrorBox, number } from './components.ts';
import { Icon } from './icons.tsx';
import { levelGroup, levelOf, normalizeKey, sameLevel } from '../lib/text.ts';
import { distinctTokens, filterRows, type Filters, type Hit } from '../lib/match.ts';
import { EMPTY, parseUrlState, serializeUrlState, type UrlState } from '../lib/urlstate.ts';
import { aggregate } from '../lib/aggregate.ts';
import { STATUSES, STATUS_LABEL, STATUS_RULE, statusCounts, statusMap, type Status } from '../lib/status.ts';
import { titleCaps } from '../lib/format.ts';
import type { Vacancy } from '../lib/wire.ts';

const BATCH = 25;
const MIN_TAB = 50;
const STATUS_MAP = statusMap();
const TAB_NOTE = 'Formasi untuk beberapa jenjang dihitung di tiap tab, jadi jumlah semua tab bisa melebihi total.';
const SEG_OFF = 'Tidak ada formasi dengan status ini di hasil 2024 yang cocok.';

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

function Kpi({ label, value, sub, small }: { label: string; value: string; sub?: string; small?: boolean }) {
  return (
    <div className="kpi-card">
      <p className="kpi-label">{label}</p>
      <p className={small ? 't-kpi-sm' : 't-kpi'} style={{ margin: 0 }}>
        {value}
      </p>
      {sub ? <p className="kpi-sub">{sub}</p> : null}
    </div>
  );
}

function StatusBadge({ id }: { id: string }) {
  const s = STATUS_MAP.get(id);
  if (!s) {
    return (
      <span className="hint">
        <span aria-hidden="true">-</span>
        <span className="visually-hidden">Tidak ada data 2024 yang cocok persis</span>
      </span>
    );
  }
  return (
    <span className={`status status-${s.status}`} title={`2024: ${number(s.peserta)} peserta SKD untuk ${number(s.formasi)} kursi`}>
      {STATUS_LABEL[s.status]}
    </span>
  );
}

function RelatedTags({ tags }: { tags: string[] }) {
  const [expanded, setExpanded] = useState(false);
  const visible = expanded ? tags : tags.slice(0, 1);
  const hiddenCount = tags.length - 1;
  return (
    <div className="cell-match">
      <span className="hint">Mirip:</span>
      {visible.map((t) => (
        <span className="tag related" key={t}>
          {t}
        </span>
      ))}
      {hiddenCount > 0 ? (
        <button type="button" className="tag related" aria-expanded={expanded} onClick={() => setExpanded((o) => !o)}>
          {expanded ? 'Lebih sedikit' : `+${hiddenCount} lainnya`}
        </button>
      ) : null}
    </div>
  );
}

function jenjangLabels(v: Vacancy): string[] {
  const out = new Set<string>();
  for (const t of v.pendidikan) {
    const level = levelOf(normalizeKey(t));
    if (level) out.add(levelGroup(level).label);
  }
  return [...out];
}

function lokasiText(v: Vacancy): string {
  return v.lokasi.length > 3 ? `${v.lokasi.slice(0, 3).join(', ')}, dan ${v.lokasi.length - 3} lainnya` : v.lokasi.join(', ');
}

function ResultTable({ hits, related }: { hits: Hit[]; related: boolean }) {
  return (
    <div className="table-scroll-container table-scroll">
      <table className="table-min-width">
        <colgroup>
          <col className="col-jab" />
          <col style={{ width: 220 }} />
          <col style={{ width: 112 }} />
          <col style={{ width: 76 }} />
          <col style={{ width: 240 }} />
          <col style={{ width: 84 }} />
          <col style={{ width: 120 }} />
        </colgroup>
        <thead>
          <tr>
            <th scope="col" className="sticky-col">Jabatan</th>
            <th scope="col">Instansi</th>
            <th scope="col">Jenjang</th>
            <th scope="col" className="num-r">Kursi</th>
            <th scope="col">Lokasi</th>
            <th scope="col">Usia</th>
            <th scope="col">Riwayat 2024</th>
          </tr>
        </thead>
        <tbody>
          {hits.map(({ v, exact, related: rel }) => {
            const levels = jenjangLabels(v);
            return (
              <tr key={v.id}>
                <td className="sticky-col">
                  <Link href={`/formasi/${v.id}`} className="cell-title">
                    {titleCaps(v.jabatan)}
                  </Link>
                  <div className="cell-match cell-line">
                    <span className="cell-sub">{v.jenis}</span>
                    {!related
                      ? exact.map((t) => (
                          <span className="tag" key={t} title={t}>
                            {t}
                          </span>
                        ))
                      : null}
                  </div>
                  {rel.length > 0 ? <RelatedTags tags={rel} /> : null}
                </td>
                <td>{v.instansi}</td>
                <td>
                  <div className="badges">
                    {levels.slice(0, 3).map((l) => (
                      <span className="badge badge-quiet" key={l}>
                        {l}
                      </span>
                    ))}
                    {levels.length > 3 ? <span className="hint">+{levels.length - 3}</span> : null}
                  </div>
                </td>
                <td className="num num-r t-medium">{number(v.jumlah)}</td>
                <td>{lokasiText(v)}</td>
                <td className="num nowrap">
                  {v.usiaMin}–{v.usiaMax}
                </td>
                <td>
                  <StatusBadge id={v.id} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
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
  const [batch, setBatch] = useState<{ filters: unknown; count: number }>({ filters: null, count: BATCH });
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

  const minorChips = useMemo(() => levelChips.filter((c) => c.count < MIN_TAB), [levelChips]);

  const batchKey = hit;
  const visible = batch.filters === batchKey ? batch.count : BATCH;

  const totalExact = hit.exact.length;
  const totalSeats = hit.exact.reduce((s, h) => s + h.v.jumlah, 0);
  const shown = Math.min(visible, totalExact);
  const pageRows = hit.exact.slice(0, shown);
  const relatedRows = hit.related.slice(0, 20);

  const countText =
    totalSeats === totalExact
      ? `${number(totalExact)} formasi.`
      : `${number(totalExact)} formasi, ${number(totalSeats)} kursi.`;
  const searchText = rows
    ? totalExact === 0
      ? 'Tidak ada formasi yang cocok.'
      : shown < totalExact
        ? `Menampilkan ${number(shown)} dari ${countText}`
        : countText
    : state.status === 'error'
      ? 'Data tidak dapat dimuat.'
      : 'Memuat data portal.';

  const hasFilter =
    text.trim() !== '' || chipLevel !== null || statusPick !== null || Object.values(filters).some((v) => v !== '');
  const activeFilterCount = Object.values(filters).filter((v) => v !== '').length;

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
    setBatch({ filters: null, count: BATCH });
    writeUrl(EMPTY);
  };

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setShowSuggest(false);
    push({ q: text.trim() });
  };

  const loaded = rows !== null && totals !== null;

  return (
    <>
      <Banner />
      {state.status === 'error' ? <ErrorState /> : null}

      <section className="kpi-strip kpi-3" aria-label="Ringkasan data portal">
        <Kpi label="Jumlah formasi" value={loaded ? number(totals.formasi) : '-'} sub="baris CPNS di portal" />
        <Kpi label="Kursi" value={loaded ? number(totals.kursi) : '-'} sub="jumlah kebutuhan" />
        <Kpi label="Instansi" value={loaded ? number(totals.instansi) : '-'} sub="yang sudah memuat formasi" />
      </section>

      <div className="tabs" role="group" aria-label="Jenjang pendidikan" title={TAB_NOTE}>
        <button type="button" className="tab" aria-pressed={chipLevel === null} onClick={() => pickChip(null)}>
          Semua
          {loaded ? <span className="count-chip">{number(totals.formasi)}</span> : null}
        </button>
        {levelChips.filter((c) => c.count >= MIN_TAB || (chipLevel !== null && sameLevel(chipLevel, c.value))).map((chip) => (
          <button
            key={chip.key}
            type="button"
            className="tab"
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

      <form className="toolbar" onSubmit={onSubmit} role="search" aria-label="Cari formasi">
        <div className="search-wrap">
          <label htmlFor="q" className="visually-hidden">
            Jurusan pendidikan
          </label>
          <Icon name="search" />
          <input
            id="q"
            name="q"
            type="search"
            value={text}
            maxLength={80}
            autoComplete="off"
            aria-describedby="q-hint"
            placeholder="Cari jurusan, contoh: INFORMATIKA"
            onChange={(e) => {
              setText(e.target.value);
              setShowSuggest(true);
            }}
            onFocus={() => setShowSuggest(true)}
            onBlur={() => window.setTimeout(() => setShowSuggest(false), 120)}
          />
          <p className="hint field-hint" id="q-hint">
            Minimal 3 huruf. Awali dengan jenjang, mis. S-1 INFORMATIKA, untuk membatasi jenjang.
          </p>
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
        </div>
        <button type="submit" className="btn">
          Cari
        </button>
        <button
          type="button"
          className="btn btn-quiet"
          aria-expanded={filtersOpen}
          aria-controls="filter-panel"
          onClick={() => setFiltersOpen((o) => !o)}
        >
          <Icon name="sliders" />
          Saringan{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
        </button>
        {hasFilter ? (
          <button type="button" className="btn btn-quiet" onClick={clearFilters}>
            Hapus filter
          </button>
        ) : null}
        <span className="spacer" />
        <div className="status-group" role="group" aria-label="Status riwayat 2024">
          <span className="status-group-label">Riwayat 2024</span>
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
      </form>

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
            <label htmlFor="f-level">Jenjang lain</label>
            <select
              id="f-level"
              value={chipLevel !== null && minorChips.some((c) => sameLevel(chipLevel, c.value)) ? chipLevel : ''}
              onChange={(e) => pickChip(e.target.value === '' ? null : e.target.value)}
            >
              <option value="">Tidak dipilih</option>
              {minorChips.map((c) => (
                <option key={c.key} value={c.value}>
                  {c.label} ({number(c.count)})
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
            <input id="f-jabatan" type="search" value={filters.jabatan} maxLength={80} onChange={(e) => setFilter('jabatan', e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="f-lokasi">Lokasi</label>
            <input id="f-lokasi" type="search" value={filters.lokasi} maxLength={80} onChange={(e) => setFilter('lokasi', e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="f-age">Usia (15 sampai 70)</label>
            <input id="f-age" type="number" inputMode="numeric" min={15} max={70} value={filters.age} onChange={(e) => setFilter('age', e.target.value)} />
          </div>
        </div>
        {hit.note ? (
          <p className="hint" role="status">
            {hit.note}
          </p>
        ) : null}
      </div>

      <div className="result-line">
        <p className="totals" id="result-count" aria-live="polite" role="status">
          {searchText}
        </p>
      </div>

      {state.status === 'ready' && rows && totalExact === 0 ? (
        <p className="empty">
          Tidak ada formasi yang cocok dengan saringan ini. Coba kata kunci lain atau longgarkan saringan instansi,
          lokasi, dan usia.
        </p>
      ) : null}

      {totalExact > 0 ? <ResultTable hits={pageRows} related={false} /> : null}

      {visible < totalExact ? (
        <div className="load-more">
          <button
            type="button"
            className="btn btn-quiet"
            aria-describedby="result-count"
            onClick={() => setBatch({ filters: batchKey, count: visible + BATCH })}
          >
            Muat lebih banyak
          </button>
        </div>
      ) : null}

      {relatedRows.length > 0 ? (
        <details className="related">
          <summary>{number(hit.related.length)} nama jurusan mirip, bukan otomatis memenuhi syarat</summary>
          <p className="hint" style={{ marginTop: 8 }}>
            Nama jurusan mirip, bukan otomatis memenuhi syarat. Cek ijazah dan PermenPAN/instansi.
          </p>
          <ResultTable hits={relatedRows} related />
        </details>
      ) : null}
    </>
  );
}
