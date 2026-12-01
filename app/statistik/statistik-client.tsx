'use client';

import Link from 'next/link';
import { useMemo } from 'react';
import { useFeed } from '../feed-provider.tsx';
import { BannerView, ErrorBox, number } from '../components.ts';
import { BarList } from '../bars.tsx';
import { Icon } from '../icons.tsx';
import { CountdownCard, Skeleton, StatCard } from '../ui.tsx';
import { aggregate, percent } from '../../lib/aggregate.ts';
import { STATUSES, STATUS_LABEL, STATUS_RULE, statusCounts } from '../../lib/status.ts';
import { wita } from '../../lib/banner.ts';

export function StatistikClient() {
  const { state, rows, meta, banner, retry } = useFeed();
  const agg = useMemo(() => (rows ? aggregate(rows, 10) : null), [rows]);
  const perStatus = useMemo(() => (rows ? statusCounts(rows.map((r) => r.id)) : null), [rows]);

  if (state.status === 'error') {
    return (
      <>
        <h1 className="visually-hidden">Statistik formasi CPNS 2026</h1>
        <ErrorBox kind={state.error?.kind ?? 'decode'} onRetry={retry} />
      </>
    );
  }

  return (
    <>
      <div className="page-head page-head-full">
        <h1>Statistik formasi CPNS 2026</h1>
        <p className="lede">
          Semua angka di halaman ini dihitung dari data portal SSCASN yang tampil di situs ini
          {meta ? `, diambil ${wita(meta.acquired_at)}` : ''}. Bukan angka resmi seluruh instansi: hanya
          instansi yang sudah memuat formasinya di portal.
        </p>
      </div>
      <BannerView banner={banner} />

      {!agg ? (
        <div role="status" aria-live="polite">
          <span className="visually-hidden">Memuat data portal.</span>
          <div className="stat-row" style={{ gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }}>
            {[0, 1, 2, 3].map((i) => (
              <div className="stat-card" key={i}>
                <Skeleton className="tall" />
                <Skeleton className="sk-w-40" />
              </div>
            ))}
          </div>
        </div>
      ) : (
        <>
          <section className="stat-row stat-row-4" aria-label="Ringkasan">
            <StatCard tone="orange" icon="list" label="Formasi" value={number(agg.formasi)} sub="baris CPNS di portal" />
            <StatCard tone="blue" icon="seat" label="Kursi" value={number(agg.kursi)} sub="jumlah kebutuhan" />
            <StatCard tone="green" icon="building" label="Instansi" value={number(agg.instansi)} sub="yang sudah memuat formasi" />
            <StatCard tone="purple" icon="briefcase" label="Nama jabatan berbeda" value={number(agg.jabatan)} />
          </section>

          <div className="chart-grid">
            <section className="panel" aria-labelledby="h-instansi">
              <h2 id="h-instansi" className="panel-head">Instansi dengan kursi terbanyak</h2>
              {agg.perInstansi[0] ? (
                <p className="panel-note" style={{ paddingTop: 14 }}>
                  {agg.perInstansi[0].name} memuat {number(agg.perInstansi[0].kursi)} kursi, atau{' '}
                  {percent(agg.perInstansi[0].kursi, agg.kursi)}% dari seluruh kursi di data ini.
                </p>
              ) : null}
              <BarList rows={agg.perInstansi} total={agg.kursi} label="Kursi per instansi" />
            </section>

            <div>
              <section className="panel" aria-labelledby="h-jenjang">
                <h2 id="h-jenjang" className="panel-head">Jenjang pendidikan mana yang paling banyak dibuka?</h2>
                <BarList rows={agg.perJenjang} total={agg.kursi} label="Kursi per jenjang" />
                <p className="hint panel-note">
                  Satu formasi bisa terbuka untuk beberapa jenjang, jadi persentase dapat melebihi 100% bila
                  dijumlahkan.
                </p>
              </section>

              <section className="panel" aria-labelledby="h-jenis">
                <h2 id="h-jenis" className="panel-head">Kursi menurut jenis formasi</h2>
                <BarList rows={agg.perJenis} total={agg.kursi} label="Kursi per jenis formasi" />
              </section>

              <CountdownCard />
            </div>
          </div>

          <section className="panel" aria-labelledby="h-jabatan" style={{ marginTop: 16 }}>
            <h2 id="h-jabatan" className="panel-head">Jabatan dengan kursi terbanyak</h2>
            <BarList rows={agg.topJabatan} total={agg.kursi} label="Jabatan terbanyak" />
          </section>

          <section className="panel panel-purple" aria-labelledby="h-status">
            <h2 id="h-status" className="panel-head panel-head-icon">
              <span className="icon-box tone-purple">
                <Icon name="history" size={22} />
              </span>
              Riwayat 2024: status yang bisa dihitung
            </h2>
            <div className="card-pad">
              <p>
                Status hanya ada untuk formasi yang cocok persis dengan data 2024 kami (instansi, kode jabatan, jenis
                formasi, dan lokasi sama persis).{' '}
                {perStatus
                  ? `Saat ini ${number(Object.values(perStatus).reduce((a, b) => a + b, 0))} dari ${number(agg.formasi)} formasi.`
                  : ''}
              </p>
            </div>
            <div className="status-tiles">
              {STATUSES.map((s) => (
                <div className={`status-tile status-${s}`} key={s}>
                  <p className="tile-n num">{number(perStatus?.[s] ?? 0)}</p>
                  <p>{STATUS_LABEL[s]}</p>
                </div>
              ))}
            </div>
            <p className="hint panel-note">{STATUS_RULE} Bukan prediksi 2026.</p>
            <p className="panel-note">
              <Link href="/riwayat-2024">Lihat seluruh riwayat 2024</Link>
            </p>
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
