'use client';

import Link from 'next/link';
import { useMemo } from 'react';
import { useFeed } from './feed-provider.tsx';
import { BannerView, ErrorBox, number } from './components.ts';
import { BarList } from './bars.tsx';
import { Icon } from './icons.tsx';
import { aggregate } from '../lib/aggregate.ts';
import { waktuWita } from '../lib/format.ts';
import { CLOSE_LABEL } from '../lib/countdown.ts';
import { statusCounts } from '../lib/status.ts';

const FEATURES = [
  {
    title: 'Cari sesuai pendidikanmu',
    body: 'Ketik jurusan, lalu saring menurut jenjang, instansi, jabatan, lokasi, dan usia. Pencocokan memakai kata utuh pada pendidikan yang tertulis di portal.',
  },
  {
    title: 'Lihat syarat dan penempatan',
    body: 'Setiap formasi punya halaman detail: kursi, rentang usia, lokasi, penghasilan yang tampil di portal, dan daftar persyaratan lengkap.',
  },
  {
    title: 'Konteks 2024, bila ada',
    body: 'Formasi yang cocok persis dengan data 2024 menampilkan peserta dan nilai SKD tahun itu. Yang tidak cocok tampil apa adanya, tanpa angka tebakan.',
  },
];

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

export function HomeClient() {
  const { state, rows, meta, banner, retry } = useFeed();
  const agg = useMemo(() => (rows ? aggregate(rows, 0) : null), [rows]);
  const matched = useMemo(
    () => (rows ? Object.values(statusCounts(rows.map((r) => r.id))).reduce((a, b) => a + b, 0) : null),
    [rows],
  );
  const waktu = meta ? waktuWita(meta.acquired_at) : null;

  return (
    <>
      <section className="hero" aria-labelledby="hero-title">
        <p className="hero-eyebrow">Formasi CPNS 2026 · data portal SSCASN</p>
        <h1 id="hero-title">Formasi CPNS 2026</h1>
        <p className="hero-lede">
          Cari formasi menurut jurusan pendidikanmu sebelum submit pendaftaran: kursi, penempatan, syarat, dan
          riwayat 2024 untuk formasi yang cocok persis.
        </p>
        <div className="hero-actions">
          <Link href="/cari" className="btn">
            Cari formasi
            <Icon name="arrowRight" />
          </Link>
          <Link href="/statistik" className="btn btn-secondary">
            Lihat statistik
          </Link>
        </div>
      </section>

      <BannerView banner={banner} />
      {state.status === 'error' ? <ErrorBox kind={state.error?.kind ?? 'decode'} onRetry={retry} /> : null}

      <section className="kpi-strip" aria-label="Ringkasan data portal">
        <div className="kpi-card">
          <p className="kpi-label">Formasi</p>
          <p className="t-kpi" style={{ margin: 0 }}>{agg ? number(agg.formasi) : '-'}</p>
          <p className="kpi-sub">baris CPNS di portal</p>
        </div>
        <div className="kpi-card">
          <p className="kpi-label">Kursi</p>
          <p className="t-kpi" style={{ margin: 0 }}>{agg ? number(agg.kursi) : '-'}</p>
          <p className="kpi-sub">jumlah kebutuhan</p>
        </div>
        <div className="kpi-card">
          <p className="kpi-label">Instansi</p>
          <p className="t-kpi" style={{ margin: 0 }}>{agg ? number(agg.instansi) : '-'}</p>
          <p className="kpi-sub">yang sudah memuat formasi</p>
        </div>
        <div className="kpi-card">
          <p className="kpi-label">Jabatan berbeda</p>
          <p className="t-kpi" style={{ margin: 0 }}>{agg ? number(agg.jabatan) : '-'}</p>
          <p className="kpi-sub">{waktu ? `data diambil ${waktu.tanggal}, ${waktu.jam}` : 'nama jabatan unik'}</p>
        </div>
      </section>

      <section className="section" aria-labelledby="h-fitur">
        <h2 id="h-fitur">Yang bisa kamu lakukan di sini</h2>
        <p>Tiga hal, semuanya dari data yang bisa dicek ke portal.</p>
        <div className="feature-grid">
          {FEATURES.map((f) => (
            <div className="feature" key={f.title}>
              <h3>{f.title}</h3>
              <p>{f.body}</p>
            </div>
          ))}
        </div>
      </section>

      {agg ? (
        <section className="section" aria-labelledby="h-kuota">
          <h2 id="h-kuota">Kuota per instansi</h2>
          <p>
            Lima instansi dengan kursi terbanyak di data portal saat ini. Instansi lain menyusul saat formasinya
            terbit di portal.
          </p>
          <div className="panel" style={{ marginTop: 16, maxWidth: '46rem' }}>
            <BarList rows={agg.perInstansi.slice(0, 5)} total={agg.kursi} label="Lima instansi dengan kursi terbanyak" />
          </div>
          <Link href="/statistik" className="btn btn-secondary">
            Semua statistik
            <Icon name="arrowRight" />
          </Link>
        </section>
      ) : null}

      <section className="section" aria-labelledby="h-2024">
        <h2 id="h-2024">Riwayat 2024 untuk formasi yang sama</h2>
        <p>
          Riwayat hanya ditampilkan bila instansi, kode jabatan, jenis formasi, dan lokasi sama persis dengan formasi
          2024. Saat ini {matched === null ? '...' : number(matched)} formasi punya padanan. Selebihnya tampil tanpa
          riwayat, karena nama unit yang berubah antar tahun tidak ditebak.
        </p>
        <Link href="/riwayat-2024" className="btn btn-secondary">
          Buka riwayat 2024
          <Icon name="arrowRight" />
        </Link>
      </section>

      <section className="section" aria-labelledby="h-faq">
        <h2 id="h-faq">Pertanyaan tentang data</h2>
        <div className="faq">
          {FAQ.map((f) => (
            <details key={f.q}>
              <summary>
                {f.q}
                <Icon name="chevronDown" />
              </summary>
              <div>
                <p>{f.a}</p>
              </div>
            </details>
          ))}
        </div>
      </section>

      <section className="section" aria-labelledby="h-cta">
        <h2 id="h-cta">Cek formasi sebelum submit</h2>
        <p>
          Situs ini informasional dan bukan situs resmi BKN. Selalu cocokkan formasi final di SSCASN sebelum mendaftar.
        </p>
        <div className="hero-actions">
          <Link href="/cari" className="btn">
            Cari formasi
            <Icon name="arrowRight" />
          </Link>
        </div>
      </section>
    </>
  );
}
