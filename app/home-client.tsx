'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { useFeed } from './feed-provider.tsx';
import { Timeline } from './timeline.tsx';
import { ErrorBox, number } from './components.ts';
import { Icon, LogoMark, Squiggle, StickerArrow, Wordmark } from './icons.tsx';
import { Skeleton, StatusBadge, gajiText, jenjangLabels, lokasiText } from './ui.tsx';
import { useDaysLeft } from './use-days-left.ts';
import { aggregate } from '../lib/aggregate.ts';
import { CLOSE_LABEL, countdownText } from '../lib/countdown.ts';
import { waktuWita, titleCaps } from '../lib/format.ts';
import { filterRows } from '../lib/match.ts';
import { commonToken, firstMatched, penempatan, topBySeats, topDistinct } from '../lib/landing.ts';
import { sourceNote } from '../lib/banner.ts';
import { STATUS_LABEL, statusCounts, statusMap } from '../lib/status.ts';
import type { Vacancy } from '../lib/wire.ts';

const STATUS_MAP = statusMap();
const GITHUB = 'https://github.com/mdprana/cpns-explorer';

const NAV = [
  { href: '#fitur', label: 'Fitur' },
  { href: '/cari', label: 'Formasi 2026' },
  { href: '/riwayat-2024', label: 'Riwayat 2024' },
  { href: '/statistik', label: 'Statistik' },
  { href: '/about', label: 'Tentang' },
  { href: '#faq', label: 'FAQ' },
] as const;

const SPY = ['fitur', 'faq'] as const;

/** Id of the landing section currently under the header, for the in-page nav items. */
function useSpy(): string | null {
  const [id, setId] = useState<string | null>(null);
  useEffect(() => {
    const seen = new Map<string, boolean>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) seen.set(e.target.id, e.isIntersecting);
        setId(SPY.find((k) => seen.get(k)) ?? null);
      },
      { rootMargin: '-96px 0px -55% 0px' },
    );
    for (const k of SPY) {
      const el = document.getElementById(k);
      if (el) io.observe(el);
    }
    return () => io.disconnect();
  }, []);
  return id;
}

const FAQ = [
  {
    q: 'Dari mana datanya?',
    a: 'Formasi diambil dari portal SSCASN BKN, lalu disimpan sebagai salinan. Waktu pengambilan tampil di bagian atas halaman Cari formasi. Riwayat 2024 berasal dari dokumen hasil seleksi instansi yang dipublikasikan.',
  },
  {
    q: 'Apakah data 2024 memprediksi 2026?',
    a: 'Tidak. Formasi, jumlah pelamar, dan soal berbeda tiap tahun. Data 2024 hanya riwayat untuk formasi yang cocok persis, dan situs ini tidak memberi angka peluang lulus.',
  },
  {
    q: 'Apa arti Kosong, Sepi, Longgar, dan Ketat?',
    a: 'Penanda tampilan dari jumlah peserta SKD 2024 dibanding kursi 2024, hanya untuk formasi yang cocok persis. Ambang batasnya ada di halaman Cari formasi dan Statistik. Bukan istilah resmi BKN.',
  },
  {
    q: 'Kapan pendaftaran CPNS 2026 ditutup?',
    a: `Menurut sumber portal, ${CLOSE_LABEL}. Jadwal bisa berubah, jadi cek pengumuman resmi di sscasn.bkn.go.id.`,
  },
  {
    q: 'Perlu akun atau bayar?',
    a: 'Tidak. Tidak ada akun, tidak ada biaya, dan nilai yang kamu isi tidak dikirim ke server.',
  },
];

const OLD_WAY = [
  'Harus tahu istilah pendidikan persis seperti tertulis di portal',
  'Menyaring per instansi, satu per satu',
  'Sulit membandingkan kursi antar formasi',
  'Tidak ada konteks pelamar tahun lalu',
];

const NEW_WAY = [
  'Cari per jurusan dengan kata utuh, bukan tebakan',
  'Syarat, lokasi, dan penghasilan dalam satu halaman',
  'Konteks 2024 hanya bila formasinya cocok persis',
];

const FEATURES = [
  {
    key: 'cari',
    eyebrow: 'Pencarian',
    title: 'Cari per jurusan',
    body: 'Ketik jurusan, lalu saring menurut jenjang, instansi, jabatan, lokasi, dan usia. Pencocokan memakai kata utuh pada pendidikan yang tertulis di portal.',
    spec: ['Kata utuh pada token pendidikan portal, tanpa tabel sinonim', 'Filter tersimpan di URL, bisa dibagikan'],
  },
  {
    key: 'detail',
    eyebrow: 'Detail',
    title: 'Detail formasi',
    body: 'Setiap formasi punya halaman sendiri: kursi, rentang usia, lokasi, penghasilan yang tampil di portal, dan daftar persyaratan lengkap.',
    spec: ['Persyaratan dibaca apa adanya dari portal', 'Tautan ke portal SSCASN untuk cek final'],
  },
  {
    key: 'riwayat',
    eyebrow: 'Riwayat',
    title: 'Riwayat 2024',
    body: 'Formasi yang cocok persis dengan data 2024 menampilkan kuota, peserta, dan penanda status tahun itu. Yang tidak cocok tampil tanpa angka tebakan.',
    spec: ['Cocok persis: instansi, kode jabatan, jenis, lokasi', 'Bukan prediksi 2026 dan tanpa persentase peluang'],
  },
] as const;

function useMenu() {
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      btn.current?.focus();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);
  return { open, setOpen, btn };
}

function Announce() {
  return (
    <div className="announce">
      <span className="announce-pill">FORMASI 2026</span>
      <span>Formasi CPNS 2026 sudah bisa dicek, lengkap dengan data 2024 untuk formasi yang cocok.</span>
      <Link href="/cari">Cek Formasi</Link>
    </div>
  );
}

function Header() {
  const { open, setOpen, btn } = useMenu();
  const spy = useSpy();
  return (
    <header className="l-header">
      <div className="l-header-in">
        <Link href="/" className="l-brand" aria-label="CPNS Explorer, ke beranda">
          <LogoMark size={36} />
          <Wordmark />
        </Link>
        <nav className="l-nav" aria-label="Navigasi utama">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} aria-current={n.href === `#${spy}` ? 'location' : undefined}>
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="l-actions">
          <Link href="/cari" className="btn btn-secondary l-cta">
            Cari Formasi
          </Link>
          <button
            ref={btn}
            type="button"
            className="icon-btn l-menu-btn"
            aria-label={open ? 'Tutup menu' : 'Buka menu'}
            aria-expanded={open}
            aria-controls="l-mobile-menu"
            onClick={() => setOpen((o) => !o)}
          >
            <Icon name={open ? 'close' : 'menu'} size={20} />
          </button>
        </div>
      </div>
      <nav id="l-mobile-menu" className="l-mobile-menu" aria-label="Menu seluler" hidden={!open}>
        {NAV.map((n) => (
          <Link key={n.href} href={n.href} onClick={() => setOpen(false)}>
            {n.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}

function DemoSearch({ rows }: { rows: readonly Vacancy[] | null }) {
  const [q, setQ] = useState('');
  const result = useMemo(() => {
    if (!rows) return null;
    if (q.trim().length < 3) return { list: topDistinct(rows, 3), searching: false, total: rows.length };
    const hit = filterRows(rows, { q, level: null, instansi: '', jabatan: '', lokasi: '', jenis: '', age: null }).exact;
    return { list: topDistinct(hit.map((h) => h.v), 3), searching: true, total: hit.length };
  }, [rows, q]);

  return (
    <div className="demo-wrap">
      <div className="demo-frame">
        <div className="demo-labels">
          <p className="hand demo-label demo-label-a">
            Hari ini: buka portal, saring satu per satu...
            <StickerArrow />
          </p>
          <p className="hand demo-label demo-label-b">
            Nanti: ketik jurusan, langsung ketemu
            <StickerArrow flip />
          </p>
        </div>
        <div className="demo-card">
          <form className="demo-form" action="/cari" method="get" role="search" aria-label="Cari formasi sesuai jurusan">
            <div className="demo-input">
              <label htmlFor="demo-q" className="visually-hidden">
                Jurusan pendidikan
              </label>
              <Icon name="search" size={20} />
              <input
                id="demo-q"
                name="q"
                type="search"
                maxLength={80}
                autoComplete="off"
                value={q}
                placeholder="Ketik jurusanmu, contoh: INFORMATIKA"
                onChange={(e) => setQ(e.target.value)}
              />
            </div>
            <button type="submit" className="btn btn-primary btn-lg">
              Cari
            </button>
          </form>
          <p className="demo-meta" role="status" aria-live="polite">
            {!result
              ? 'Memuat formasi dari portal.'
              : result.searching
                ? result.total === 0
                  ? 'Belum ada formasi yang cocok persis. Coba kata utuh lain.'
                  : `${number(result.total)} formasi cocok. Tiga instansi dengan kursi terbanyak:`
                : 'Tiga formasi berkursi terbanyak dari instansi berbeda:'}
          </p>
          {!result ? (
            <div aria-hidden="true">
              {[0, 1, 2].map((i) => (
                <div className="demo-item" key={i}>
                  <Skeleton className="sk-w-40" />
                </div>
              ))}
            </div>
          ) : (
            <ul className="demo-list">
              {result.list.map((v) => (
                <li className="demo-item" key={v.id}>
                  <Link href={`/formasi/${v.id}`}>{titleCaps(v.jabatan)}</Link>
                  <span className="seat">
                    {number(v.jumlah)}
                    <small>kursi</small>
                  </span>
                  <span className="sub">
                    {[titleCaps(v.instansi), penempatan(v, 1)].filter(Boolean).join(' · ')}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

function Hero({ rows }: { rows: readonly Vacancy[] | null }) {
  const days = useDaysLeft();
  const { meta } = useFeed();
  const agg = useMemo(() => (rows ? aggregate(rows, 0) : null), [rows]);
  const tanggal = meta ? waktuWita(meta.acquired_at)?.tanggal : null;
  return (
    <section className="hero" aria-labelledby="hero-title">
      <p className="hero-fact">
        {agg && tanggal ? (
          <>
            <strong>{number(agg.kursi)}</strong> kursi di <strong>{number(agg.instansi)}</strong> instansi, diambil{' '}
            {tanggal}
          </>
        ) : (
          'Memuat data portal.'
        )}
      </p>
      <h1 id="hero-title">
        Cari Formasi CPNS 2026
        <br className="br-wide" /> Sesuai{' '}
        <span className="hero-key">
          Jurusanmu
          <Squiggle />
        </span>
        .
      </h1>
      <p className="hero-sub">
        Ketik jurusanmu, lihat kursi, syarat, dan lokasi formasi CPNS 2026 dari portal SSCASN, plus konteks pelamar
        2024 untuk formasi yang cocok persis.
      </p>
      <div className="hero-actions">
        <Link href="/cari" className="btn btn-primary btn-lg">
          Cari Formasi Sesuai Jurusan
        </Link>
        <Link href="/statistik" className="btn btn-secondary btn-lg">
          Lihat Statistik
        </Link>
      </div>
      <p className="hero-urgency">{countdownText(days)}.</p>
      <DemoSearch rows={rows} />
    </section>
  );
}

function StatBar() {
  const { state, rows, meta, banner, retry } = useFeed();
  const agg = useMemo(() => (rows ? aggregate(rows, 0) : null), [rows]);
  const cells = [
    { n: agg?.instansi, l: 'Instansi', c: '', tone: 'navy', icon: 'building' },
    { n: agg?.jabatan, l: 'Jabatan berbeda', c: 'is-orange', tone: 'orange', icon: 'briefcase' },
    { n: agg?.kursi, l: 'Kursi', c: 'is-blue', tone: 'blue', icon: 'seat' },
    { n: agg?.formasi, l: 'Formasi', c: 'is-green', tone: 'green', icon: 'list' },
  ] as const;
  return (
    <div className="l-container">
      {state.status === 'error' ? (
        <ErrorBox kind={state.error?.kind ?? 'decode'} onRetry={retry} />
      ) : (
        <>
          <div className="statbar" role="group" aria-label="Ringkasan data portal">
            {cells.map((c) => (
              <div className="statbar-cell" key={c.l}>
                <span className={`icon-box tone-${c.tone}`}>
                  <Icon name={c.icon} size={20} />
                </span>
                {agg ? <p className={`statbar-n ${c.c}`}>{number(c.n)}</p> : <Skeleton className="tall" />}
                <p className="statbar-l">{c.l}</p>
              </div>
            ))}
          </div>
          <p className="statbar-foot" role="status">
            {meta && banner ? sourceNote(meta, banner.kind) : 'Memuat data portal.'}
          </p>
        </>
      )}
    </div>
  );
}

function Why() {
  return (
    <section className="l-section" aria-labelledby="h-why">
      <div className="sec-head">
        <h2 id="h-why">Kenapa Mencari Formasi di Portal Terasa Melelahkan?</h2>
        <p>Portal lengkap, tetapi belum dirancang untuk bertanya: formasi mana yang menerima jurusanku?</p>
      </div>
      <div className="compare">
        <div className="compare-old">
          <h3>Cara biasa</h3>
          <ul>
            {OLD_WAY.map((t) => (
              <li key={t}>
                <span className="chip-x">
                  <Icon name="cross" size={16} />
                </span>
                <span>{t}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="compare-new">
          <h3>CPNS Explorer</h3>
          <ul>
            {NEW_WAY.map((t) => (
              <li key={t}>
                <span className="chip-ok">
                  <Icon name="check" size={16} />
                </span>
                <span>{t}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

function PreviewCari({ rows, token }: { rows: readonly Vacancy[]; token: string | null }) {
  const list = useMemo(() => {
    if (!token) return topDistinct(rows, 3);
    const hit = filterRows(rows, { q: token, level: null, instansi: '', jabatan: '', lokasi: '', jenis: '', age: null });
    return topDistinct(hit.exact.length ? hit.exact.map((h) => h.v) : [...rows], 3);
  }, [rows, token]);
  return (
    <>
      <div className="prev-q">
        <Icon name="search" size={18} />
        <span>{token ?? 'Jurusan'}</span>
      </div>
      <ul className="demo-list" style={{ marginTop: 8 }}>
        {list.map((v) => (
          <li className="demo-item" key={v.id}>
            <Link href={`/formasi/${v.id}`}>{titleCaps(v.jabatan)}</Link>
            <span className="seat">
              {number(v.jumlah)}
              <small>kursi</small>
            </span>
            <span className="sub">
              {v.instansi} · {jenjangLabels(v).slice(0, 3).join(', ') || 'jenjang tidak disebut'}
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}

function PreviewDetail({ v }: { v: Vacancy }) {
  return (
    <>
      <p style={{ margin: 0, fontWeight: 700, color: 'var(--navy)', fontSize: 18 }}>{titleCaps(v.jabatan)}</p>
      <p className="hint" style={{ margin: '2px 0 14px' }}>
        {v.instansi} · {v.jenis}
      </p>
      <div className="tiles">
        <div className="tile">
          <p className="tile-n num">{number(v.jumlah)}</p>
          <p className="tile-l">kursi</p>
        </div>
        <div className="tile">
          <p className="tile-n num">
            {v.usiaMin}-{v.usiaMax}
          </p>
          <p className="tile-l">rentang usia</p>
        </div>
        <div className="tile">
          <p className="tile-n num" style={{ fontSize: 16, lineHeight: 1.3 }}>
            {gajiText(v)}
          </p>
          <p className="tile-l">penghasilan di portal</p>
        </div>
      </div>
      <h3 style={{ fontSize: 14, margin: '18px 0 6px' }}>Persyaratan</h3>
      {v.syarat.length === 0 ? (
        <p className="hint">Tidak disebut portal.</p>
      ) : (
        <ol className="requirements" style={{ fontSize: 14.5, margin: 0 }}>
          {v.syarat.slice(0, 3).map((s, i) => (
            <li key={`${s.text}-${i}`}>{s.text.length > 140 ? `${s.text.slice(0, 140)}...` : s.text}</li>
          ))}
        </ol>
      )}
      <p className="hint" style={{ margin: '10px 0 0' }}>
        Lokasi: {lokasiText(v)}
      </p>
    </>
  );
}

function PreviewRiwayat({ rows }: { rows: readonly Vacancy[] }) {
  const m = useMemo(() => firstMatched(rows, STATUS_MAP), [rows]);
  if (!m) return <p className="hint">Belum ada formasi 2026 yang cocok persis dengan data 2024.</p>;
  return (
    <>
      <p style={{ margin: 0, fontWeight: 700, color: 'var(--navy)', fontSize: 18 }}>{titleCaps(m.v.jabatan)}</p>
      <p className="hint" style={{ margin: '2px 0 14px' }}>
        {m.v.instansi} · {m.v.jenis}
      </p>
      <div className="tiles">
        <div className="tile">
          <p className="tile-n num">{number(m.info.formasi)}</p>
          <p className="tile-l">kuota 2024</p>
        </div>
        <div className="tile">
          <p className="tile-n num">{number(m.info.peserta)}</p>
          <p className="tile-l">peserta SKD 2024</p>
        </div>
        <div className="tile">
          <p className="tile-n">
            <span className={`status status-${m.info.status}`}>{STATUS_LABEL[m.info.status]}</span>
          </p>
          <p className="tile-l">penanda tampilan</p>
        </div>
      </div>
      <p className="hint" style={{ margin: '14px 0 0' }}>
        Riwayat tahun lalu untuk formasi yang sama persis, bukan prediksi 2026.
      </p>
    </>
  );
}

function Fitur() {
  const { state, rows } = useFeed();
  const [active, setActive] = useState(0);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const token = useMemo(() => (rows ? commonToken(rows) : null), [rows]);
  const lead = useMemo(() => (rows ? topBySeats(rows, 1)[0] ?? null : null), [rows]);
  const matched = useMemo(() => (rows ? firstMatched(rows, STATUS_MAP) : null), [rows]);

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const last = FEATURES.length - 1;
    const next =
      e.key === 'ArrowDown' || e.key === 'ArrowRight'
        ? active === last ? 0 : active + 1
        : e.key === 'ArrowUp' || e.key === 'ArrowLeft'
          ? active === 0 ? last : active - 1
          : e.key === 'Home' ? 0 : e.key === 'End' ? last : null;
    if (next === null) return;
    e.preventDefault();
    setActive(next);
    refs.current[next]?.focus();
  };

  const f = FEATURES[active];
  const links = [
    { href: '/cari', label: 'Buka pencarian' },
    { href: lead ? `/formasi/${lead.id}` : '/cari', label: lead ? 'Buka detail formasi ini' : 'Cari formasi untuk melihat detail' },
    { href: matched ? `/formasi/${matched.v.id}` : '/riwayat-2024', label: matched ? 'Buka formasi dengan riwayat' : 'Lihat riwayat 2024' },
  ];

  return (
    <section id="fitur" className="l-section alt" aria-labelledby="h-fitur">
      <div className="sec-head">
        <h2 id="h-fitur">Tiga Hal yang Bisa Kamu Lakukan di Sini</h2>
        <p>Semuanya dari data yang bisa dicek ke portal. Pilih satu untuk melihat contoh nyatanya.</p>
      </div>
      <div className="fitur">
        <div>
          <div className="fitur-rail" role="tablist" aria-label="Fitur" aria-orientation="vertical" onKeyDown={onKey}>
            {FEATURES.map((x, i) => (
              <button
                key={x.key}
                ref={(el) => {
                  refs.current[i] = el;
                }}
                type="button"
                role="tab"
                id={`tab-${x.key}`}
                aria-selected={active === i}
                aria-controls="fitur-panel"
                tabIndex={active === i ? 0 : -1}
                className="fitur-tab"
                onClick={() => setActive(i)}
              >
                <span className="eyebrow">{x.eyebrow}</span>
                <span className="title">{x.title}</span>
                <span className="more">{x.body}</span>
              </button>
            ))}
          </div>
          <Link className="fitur-link" href={links[active].href}>
            {links[active].label}
          </Link>
        </div>

        <div className="win">
          <div className="win-bar">
            <div className="win-dots" aria-hidden="true">
              <span style={{ background: '#ef4444' }} />
              <span style={{ background: '#eab308' }} />
              <span style={{ background: '#22c55e' }} />
            </div>
            <span className="win-url">cpns.mdprana.site/cari</span>
            {state.status === 'ready' ? (
              <span className="win-saved">
                <span className="dot" style={{ background: '#22c55e' }} aria-hidden="true" />
                Data tersimpan
              </span>
            ) : null}
          </div>
          <div id="fitur-panel" role="tabpanel" aria-labelledby={`tab-${f.key}`} tabIndex={0}>
            <div className="win-body">
              {state.status === 'error' ? (
                <p className="hint">Data portal belum bisa dimuat, jadi contoh tidak tampil.</p>
              ) : !rows ? (
                <div role="status">
                  <span className="visually-hidden">Memuat contoh dari data portal.</span>
                  <Skeleton className="tall" />
                  <div style={{ height: 12 }} />
                  <Skeleton className="sk-w-40" />
                </div>
              ) : f.key === 'cari' ? (
                <PreviewCari rows={rows} token={token} />
              ) : f.key === 'detail' ? (
                lead ? <PreviewDetail v={lead} /> : null
              ) : (
                <PreviewRiwayat rows={rows} />
              )}
            </div>
            <div className="prev-spec">
              <h3>Spesifikasi modul ini</h3>
              <ul>
                {f.spec.map((s) => (
                  <li key={s}>
                    <Icon name="check" size={18} />
                    <span>{s}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function Kursi() {
  const { state, rows, retry } = useFeed();
  const agg = useMemo(() => (rows ? aggregate(rows, 0) : null), [rows]);
  const perStatus = useMemo(() => (rows ? statusCounts(rows.map((r) => r.id)) : null), [rows]);
  const matched = perStatus ? Object.values(perStatus).reduce((a, b) => a + b, 0) : 0;
  const top = useMemo(() => (rows ? topBySeats(rows, 5) : []), [rows]);
  const first = agg?.perInstansi[0];

  return (
    <section id="formasi-kosong" className="l-section alt" aria-labelledby="h-kursi" style={{ paddingTop: 0 }}>
      <div className="sec-head">
        <span className="pill">Data CPNS 2026</span>
        <h2 id="h-kursi" style={{ marginTop: 16 }}>
          {agg ? `${number(agg.kursi)} kursi CPNS 2026, per instansi` : 'Kursi CPNS 2026, per instansi'}
        </h2>
        <p>Dihitung dari formasi yang sudah termuat di portal SSCASN. Instansi lain menyusul saat formasinya terbit.</p>
      </div>

      {state.status === 'error' ? (
        <ErrorBox kind={state.error?.kind ?? 'decode'} onRetry={retry} />
      ) : !agg || !first ? (
        <div className="big-stats" role="status">
          <span className="visually-hidden">Memuat data portal.</span>
          {[0, 1, 2].map((i) => (
            <div className="big-stat" key={i}>
              <Skeleton className="tall" />
            </div>
          ))}
        </div>
      ) : (
        <>
          <div className="big-stats">
            <div className="big-stat lead">
              <p className="n">{number(agg.kursi)}</p>
              <p className="d">kursi pada seluruh formasi CPNS yang termuat di portal</p>
              <p className="hl">
                Terbanyak: {first.name}, {number(first.kursi)} kursi
              </p>
            </div>
            <div className="big-stat">
              <p className="n">{number(agg.instansi)}</p>
              <p className="d">instansi sudah memuat formasi</p>
              <p className="hl">{number(first.jabatan)} jabatan berbeda di instansi terbesar</p>
            </div>
            <div className="big-stat">
              <p className="n">{number(matched)}</p>
              <p className="d">formasi punya padanan persis di data 2024</p>
              <p className="hl">dari {number(agg.formasi)} formasi di portal</p>
            </div>
          </div>

          <div className="rowcards" role="table" aria-label="Lima formasi dengan kursi terbanyak">
            <div className="rowcards-head" role="row">
              <span role="columnheader">Jabatan</span>
              <span role="columnheader">Instansi</span>
              <span role="columnheader">Jenjang</span>
              <span className="r" role="columnheader">Kuota</span>
              <span className="r" role="columnheader">Penghasilan</span>
            </div>
            {top.map((v) => (
              <div className="rowcard" role="row" key={v.id}>
                <div className="jab" role="cell">
                  <Link href={`/formasi/${v.id}`}>{titleCaps(v.jabatan)}</Link>
                  {STATUS_MAP.has(v.id) ? <StatusBadge id={v.id} /> : null}
                </div>
                <div className="col" role="cell">
                  <span className="cc" aria-hidden="true">Instansi</span>
                  {v.instansi}
                </div>
                <div className="col" role="cell">
                  <span className="cc" aria-hidden="true">Jenjang</span>
                  {jenjangLabels(v).slice(0, 3).join(', ') || '-'}
                </div>
                <div className="kuota r" role="cell">
                  <span className="cc" aria-hidden="true">Kuota</span>
                  {number(v.jumlah)} kursi
                </div>
                <div className="col r" role="cell">
                  <span className="cc" aria-hidden="true">Penghasilan</span>
                  {gajiText(v)}
                </div>
              </div>
            ))}
          </div>
          <div className="section-cta">
            <Link href="/cari" className="btn btn-primary btn-lg">
              Lihat semua formasi
            </Link>
          </div>
        </>
      )}
    </section>
  );
}

function FreeBand() {
  return (
    <section className="band" aria-labelledby="h-gratis">
      <div className="band-in">
        <div>
          <h2 id="h-gratis">Gratis, tanpa akun</h2>
          <ul>
            <li>
              <Icon name="check" size={18} />
              <span>Tanpa login dan tanpa biaya.</span>
            </li>
            <li>
              <Icon name="check" size={18} />
              <span>Nilai yang kamu isi tidak dikirim ke server.</span>
            </li>
            <li>
              <Icon name="check" size={18} />
              <span>Sumber data dan waktu pengambilannya selalu terlihat.</span>
            </li>
          </ul>
        </div>
        <Link href="/cari" className="btn btn-primary btn-lg">
          Cari formasi sekarang
        </Link>
      </div>
    </section>
  );
}

function Faq() {
  return (
    <section id="faq" className="l-section" aria-labelledby="h-faq">
      <div className="sec-head">
        <h2 id="h-faq">Pertanyaan tentang Data</h2>
        <p>Jawaban singkat soal sumber, batasan, dan cara membaca penanda.</p>
      </div>
      <div className="faq-list">
        {FAQ.map((f) => (
          <details className="faq-item" name="faq" key={f.q}>
            <summary>
              {f.q}
              <span className="faq-chev" aria-hidden="true">
                <Icon name="chevronDown" size={16} />
              </span>
            </summary>
            <div className="faq-body">
              <p>{f.a}</p>
            </div>
          </details>
        ))}
      </div>
      <div className="faq-more">
        <div>
          <h3>Masih punya pertanyaan lain?</h3>
          <p>Pengumuman dan aturan resmi ada di portal SSCASN.</p>
        </div>
        <a className="btn btn-primary" href="https://sscasn.bkn.go.id" rel="noopener noreferrer">
          Buka sscasn.bkn.go.id
          <Icon name="external" size={16} />
          <span className="visually-hidden"> (tab baru)</span>
        </a>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="l-footer">
      <div className="l-footer-in">
        <div>
          <Link href="/" className="l-brand" aria-label="CPNS Explorer, ke beranda">
            <LogoMark size={36} />
            <Wordmark />
          </Link>
          <p>Pencarian formasi CPNS 2026 menurut jurusan, dari data portal SSCASN.</p>
          <p>Gratis, tanpa akun, dan tanpa analitik pihak ketiga.</p>
        </div>
        <div>
          <h2>Produk</h2>
          <ul>
            <li><Link href="/cari">Cari formasi</Link></li>
            <li><Link href="/statistik">Statistik</Link></li>
            <li><Link href="/riwayat-2024">Riwayat 2024</Link></li>
          </ul>
        </div>
        <div>
          <h2>Info</h2>
          <ul>
            <li><Link href="/about">Tentang</Link></li>
            <li>
              <a href="https://sscasn.bkn.go.id" rel="noopener noreferrer">
                Portal SSCASN
              </a>
            </li>
            <li>
              <a href={GITHUB} rel="noopener noreferrer">
                Kode sumber GitHub
              </a>
            </li>
          </ul>
        </div>
        <div>
          <h2>Disclaimer</h2>
          <p style={{ marginTop: 0 }}>
            Situs informasional, tidak berafiliasi dengan BKN. Riwayat 2024 adalah catatan historis, bukan prediksi
            2026. Verifikasi selalu ke portal SSCASN.
          </p>
        </div>
      </div>
      <div className="l-footer-bottom">
        <p>© 2026 CPNS Explorer</p>
        <p>Tidak berafiliasi dengan BKN.</p>
      </div>
    </footer>
  );
}

export function HomeClient() {
  const { rows } = useFeed();
  return (
    <div className="landing">
      <Announce />
      <Header />
      <main>
        <Hero rows={rows} />
        <Timeline />
        <StatBar />
        <Why />
        <Fitur />
        <Kursi />
        <FreeBand />
        <Faq />
      </main>
      <Footer />
    </div>
  );
}