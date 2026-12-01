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
        <ErrorBox kind={state.error?.kind ?? 'decode'} onRetry={retry} />
      </>
    );
  }

  return (
    <>
      {/* Page head with lede text */}
      <div className="page-head page-head-full">
        <p className="lede">
          Semua angka di halaman ini dihitung dari data portal SSCASN yang tampil di situs ini
          {meta ? `, diambil ${wita(meta.acquired_at)}` : ''}. Bukan ang­ka resmi seluruh instansi: hanya
          instansi yang sudah memuat formasinya di portal.
        </p>
      </div>
      <BannerView banner={banner} />

      {/* Loading skeleton for stat row */}
      {!agg ? (
        <div role="status" aria-live="polite">
          <span className="visually-hidden">Memuat data portal.</span>
          <div className="stat-row stat-row-3" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
            {[0, 1, 2].map((i) => (
              <div className="stat-card" key={i}>
                <Skeleton className="tall" />
                <Skeleton className="sk-w-40" />
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="stat-main-rail">
          {/* Main column */}
          <main className="stat-main">
            {/* Stat row – 3 cards, aligned with Jawara ASN colors */}
            <section className="stat-row stat-row-3" aria-label="Ringkasan">
              <StatCard tone="orange" icon="list" label="Formasi" value={number(agg.formasi)} sub="baris CPNS di portal" />
              <StatCard tone="blue" icon="seat" label="Kursi" value={number(agg.kursi)} sub="jumlah kebutuhan" />
              <StatCard tone="green" icon="building" label="Instansi" value={number(agg.instansi)} sub="yang sudah memuat formasi" />
            </section>

            {/* Chart grid – charts above rail */}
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

              <section className="panel" aria-labelledby="h-jabatan">
                <h2 id="h-jabatan" className="panel-head">Jabatan dengan kursi terbanyak</h2>
                <BarList rows={agg.topJabatan} total={agg.kursi} label="Jabatan terbanyak" />
              </section>
            </div>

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
          </main>

          {/* Right rail – countdown + riwayat 2024 */}
          <aside className="stat-rail">
            <CountdownCard />
            <section className="side-card" aria-labelledby="h-detail-riwayat">
              <h2 className="side-card-head" id="h-detail-riwayat">
                <span className="side-icon">
                  <Icon name="history" size={18} />
                </span>
                Riwayat 2024
              </h2>
              {perStatus ? (
                <p className="side-stat-copy">
                  {number(Object.values(perStatus).reduce((a, b) => a + b, 0))} dari <strong>{number(agg.formasi)}</strong> formasi punya riwayat pelamar 2024.
                </p>
              ) : (
                <p className="side-stat-copy">
                  Belum ada data 2024 yang cocok persis untuk formasi ini.
                </p>
              )}
              <Link className="side-more" href="/riwayat-2024">
                Pelajari data 2024
                <Icon name="arrowRight" size={14} />
              </Link>
            </section>
          </aside>
        </div>
      )}
    </>
  );
}