'use client';

import Link from 'next/link';
import { useMemo } from 'react';
import { useFeed } from '../feed-provider.tsx';
import { BannerView, ErrorBox, number } from '../components.ts';
import { BarList } from '../bars.tsx';
import { aggregate, percent } from '../../lib/aggregate.ts';
import { STATUSES, STATUS_LABEL, STATUS_RULE, statusCounts } from '../../lib/status.ts';
import { waktuWita } from '../../lib/format.ts';

export function StatistikClient() {
  const { state, rows, meta, banner, retry } = useFeed();
  const agg = useMemo(() => (rows ? aggregate(rows, 10) : null), [rows]);
  const perStatus = useMemo(() => (rows ? statusCounts(rows.map((r) => r.id)) : null), [rows]);
  const waktu = meta ? waktuWita(meta.acquired_at) : null;

  if (state.status === 'error') return <ErrorBox kind={state.error?.kind ?? 'decode'} onRetry={retry} />;

  return (
    <>
      <div className="page-head">
        <h1>Statistik formasi CPNS 2026</h1>
        <p className="lede">
          Semua angka di halaman ini dihitung dari data portal SSCASN yang tampil di situs ini
          {waktu ? `, diambil ${waktu.tanggal} ${waktu.jam}` : ''}. Bukan angka resmi seluruh instansi: hanya
          instansi yang sudah memuat formasinya di portal.
        </p>
      </div>
      <BannerView banner={banner} />

      {!agg ? (
        <p className="hint">Memuat data portal.</p>
      ) : (
        <>
          <section className="kpi-strip" aria-label="Ringkasan" style={{ border: '1px solid var(--n-200)', borderRadius: 10, marginBottom: 16, overflow: 'hidden' }}>
            <div className="kpi-card">
              <p className="kpi-label">Formasi</p>
              <p className="t-kpi" style={{ margin: 0 }}>{number(agg.formasi)}</p>
            </div>
            <div className="kpi-card">
              <p className="kpi-label">Kursi</p>
              <p className="t-kpi" style={{ margin: 0 }}>{number(agg.kursi)}</p>
            </div>
            <div className="kpi-card">
              <p className="kpi-label">Instansi</p>
              <p className="t-kpi" style={{ margin: 0 }}>{number(agg.instansi)}</p>
            </div>
            <div className="kpi-card">
              <p className="kpi-label">Nama jabatan berbeda</p>
              <p className="t-kpi" style={{ margin: 0 }}>{number(agg.jabatan)}</p>
            </div>
          </section>

          {agg.perInstansi[0] ? (
            <p>
              {agg.perInstansi[0].name} memuat {number(agg.perInstansi[0].kursi)} kursi, atau{' '}
              {percent(agg.perInstansi[0].kursi, agg.kursi)}% dari seluruh kursi di data ini.
            </p>
          ) : null}

          <div className="stat-grid">
            <section className="panel" aria-labelledby="h-instansi">
              <h2 id="h-instansi" className="panel-head">Kursi per instansi</h2>
              <BarList rows={agg.perInstansi} total={agg.kursi} label="Kursi per instansi" />
            </section>

            <div>
              <section className="panel" aria-labelledby="h-jenjang">
                <h2 id="h-jenjang" className="panel-head">Formasi per jenjang pendidikan</h2>
                <BarList rows={agg.perJenjang} total={agg.kursi} label="Kursi per jenjang" />
                <p className="hint" style={{ padding: '0 16px 12px', margin: 0 }}>
                  Satu formasi bisa menerima beberapa jenjang, jadi baris tidak dijumlahkan menjadi total.
                  Persen terhadap total kursi.
                </p>
              </section>

              <section className="panel" aria-labelledby="h-jenis">
                <h2 id="h-jenis" className="panel-head">Kursi per jenis formasi</h2>
                <BarList rows={agg.perJenis} total={agg.kursi} label="Kursi per jenis formasi" />
              </section>
            </div>
          </div>

          <section className="panel" aria-labelledby="h-jabatan" style={{ marginTop: 16 }}>
            <h2 id="h-jabatan" className="panel-head">Jabatan dengan kursi terbanyak</h2>
            <BarList rows={agg.topJabatan} total={agg.kursi} label="Jabatan terbanyak" />
          </section>

          <section className="panel" aria-labelledby="h-status">
            <h2 id="h-status" className="panel-head">Riwayat 2024: status yang bisa dihitung</h2>
            <div style={{ padding: '12px 16px' }}>
              <p>
                Status hanya ada untuk formasi yang cocok persis dengan data 2024 kami (instansi, kode jabatan, jenis
                formasi, dan lokasi sama persis).{' '}
                {perStatus
                  ? `Saat ini ${number(Object.values(perStatus).reduce((a, b) => a + b, 0))} dari ${number(agg.formasi)} formasi.`
                  : ''}
              </p>
              <ul className="plain">
                {STATUSES.map((s) => (
                  <li key={s}>
                    {STATUS_LABEL[s]}: {number(perStatus?.[s] ?? 0)} formasi
                  </li>
                ))}
              </ul>
              <p className="hint">{STATUS_RULE} Bukan prediksi 2026.</p>
              <p style={{ marginBottom: 0 }}>
                <Link href="/riwayat-2024">Lihat seluruh riwayat 2024</Link>
              </p>
            </div>
          </section>

          <p className="hint">
            Provinsi tidak ditampilkan: portal tidak menyediakan kolom provinsi, dan situs ini tidak menebaknya dari
            nama unit.
          </p>
        </>
      )}
    </>
  );
}
