'use client';

import Link from 'next/link';
import { use, useMemo, useState } from 'react';
import { useFeed } from '../../feed-provider.tsx';
import { CompareCheck } from '../../compare.tsx';
import { filterPlacements, groupFormasi, groupKey } from '../../../lib/formasi.ts';
import type { Vacancy } from '../../../lib/wire.ts';
import { PageShell } from '../../shell.tsx';
import { Timeline } from '../../timeline.tsx';
import { BannerView, ErrorBox, number } from '../../components.ts';
import { SOURCES, groupById, isSuppressed, lookupHistory } from '../../../lib/history.ts';
import { wita } from '../../../lib/banner.ts';
import { Icon } from '../../icons.tsx';
import { CountdownCard, SkeletonRows, jenjangLevels } from '../../ui.tsx';
import { STATUS_LABEL, STATUS_RULE, statusFor } from '../../../lib/status.ts';
import { titleCaps } from '../../../lib/format.ts';
import { compareSkd, parseScores, thresholds, type Part } from '../../../lib/score.ts';

const SUPPRESSED_TEXT = 'jumlah terlalu kecil untuk ditampilkan';

function Banner() {
  const { banner } = useFeed();
  return <BannerView banner={banner} />;
}

function ScoreInput({ groupId }: { groupId: string | null }) {
  const group = groupId ? groupById(groupId) : undefined;
  const [raw, setRaw] = useState<Record<Part, string>>({ twk: '', tiu: '', tkp: '' });
  const [touched, setTouched] = useState(false);

  const parsed = useMemo(
    () => parseScores({ twk: raw.twk, tiu: raw.tiu, tkp: raw.tkp }),
    [raw],
  );

  if (!group) {
    return (
      <section>
        <h2>Bandingkan dengan data 2024</h2>
        <p className="hint">
          Data 2024 untuk formasi ini tidak tersedia di sumber yang kami punya.
        </p>
      </section>
    );
  }

  const th = thresholds(group.jenis_formasi, parsed.ok ? parsed.scores : { twk: 0, tiu: 0, tkp: 0 });
  const comparisons = parsed.ok ? compareSkd(parsed.total, group) : [];

  return (
    <section>
      <h2>Bandingkan dengan data 2024</h2>
      <p className="hint">
        Isi nilai SKD Anda untuk melihat posisinya terhadap data agregat 2024 pada formasi yang cocok.
        Nilai ini hanya disimpan di halaman ini, tidak dikirim ke mana pun.
      </p>
      <div className="score-grid">
        {(['twk', 'tiu', 'tkp'] as Part[]).map((p) => (
          <div className="field" key={p}>
            <label htmlFor={`s-${p}`}>{p.toUpperCase()}</label>
            <input
              id={`s-${p}`}
              type="number"
              inputMode="numeric"
              value={raw[p]}
              onChange={(e) => {
                setTouched(true);
                setRaw((r) => ({ ...r, [p]: e.target.value }));
              }}
            />
            {!parsed.ok && parsed.errors[p] ? (
              <p className="inline-error">{parsed.errors[p]}</p>
            ) : null}
          </div>
        ))}
      </div>

      {touched && !parsed.ok ? (
        <p className="inline-error">Periksa kembali nilai yang diisi. Tidak ada perbandingan yang ditampilkan.</p>
      ) : null}

      {parsed.ok ? (
        <div className="score-result">
          <p>
            <strong>Total SKD: {parsed.total}</strong> dari 550
          </p>
          {th.applicable ? (
            <>
              <p className="hint">
                Ambang batas SKD 2024 formasi UMUM: TWK 65, TIU 80, TKP 166 (KepmenPAN-RB 321/2024)
              </p>
              <ul>
                {th.parts.map((x) => (
                  <li key={x.part}>
                    {x.part.toUpperCase()} {parsed.scores[x.part]} {x.verdict === 'above' ? 'di atas' : x.verdict === 'equal' ? 'sama dengan' : 'di bawah'} {x.ref}
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="hint">{th.note}</p>
          )}
          {comparisons.length > 0 ? (
            <ul>
              {comparisons.map((c) => (
                <li key={c.label}>{c.text}</li>
              ))}
            </ul>
          ) : (
            <p className="hint">{SUPPRESSED_TEXT}.</p>
          )}
        </div>
      ) : null}
    </section>
  );
}

function Placements({ rows, vacancy }: { rows: Vacancy[]; vacancy: Vacancy }) {
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const groups = useMemo(() => groupFormasi(rows).groups, [rows]);
  const group = groups.get(groupKey(vacancy))!;
  const matches = filterPlacements(group.rows, query);
  const education = [...new Set(group.rows.flatMap((v) => v.pendidikan))];
  return <section className="detail-section" aria-labelledby="placements-heading">
    <h2 id="placements-heading">Jabatan ini di seluruh penempatan</h2>
    <p>{number(group.seats)} kursi, {number(group.rows.length)} baris penempatan. Total seluruh kelompok, tidak mengikuti filter pencarian.</p>
    <p>Cakupan pendidikan kelompok: {education.join(', ') || 'Tidak disebut portal'}. Tidak berlaku untuk semua penempatan.</p>
    <label htmlFor="placement-search">Cari lokasi, pendidikan, atau jenis</label>
    <input id="placement-search" value={query} onChange={(e) => { setQuery(e.target.value); setPage(0); }} />
    <p>{number(matches.length)} dari {number(group.rows.length)} baris penempatan, {number(matches.reduce((sum, v) => sum + v.jumlah, 0))} kursi cocok.</p>
    {!matches.length && <p>Tidak ada penempatan cocok. <button type="button" onClick={() => { setQuery(''); setPage(0); }}>Hapus pencarian</button></p>}
    <ul className="placement-list">{matches.slice(page * 20, page * 20 + 20).map((v) => <li key={v.id}>
      <Link href={`/formasi/${v.id}`}>{v.lokasi.join(', ') || 'Lokasi tidak disebut portal'}</Link> {v.id === vacancy.id && <strong>Penempatan dibuka</strong>}
      <p>{v.pendidikan.join(', ') || 'Pendidikan tidak disebut portal'} · {v.jenis} · {number(v.jumlah)} kursi</p>
      <CompareCheck vacancy={v} />
    </li>)}</ul>
    {matches.length > 20 && <div><button type="button" disabled={page === 0} onClick={() => setPage(page - 1)}>Sebelumnya</button> Halaman {page + 1} dari {Math.ceil(matches.length / 20)} <button type="button" disabled={(page + 1) * 20 >= matches.length} onClick={() => setPage(page + 1)}>Berikutnya</button></div>}
  </section>;
}

export default function Detail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { state, rows, meta } = useFeed();
  const vacancy = rows?.find((v) => v.id === id) ?? null;
  const group = useMemo(() => lookupHistory(id), [id]);

  if (state.status === 'error') {
    return (
      <PageShell title="Detail formasi">
        <ErrorBox kind={state.error?.kind ?? 'decode'} />
      </PageShell>
    );
  }

  if (state.status === 'loading' || !rows) {
    return (
      <PageShell title="Detail formasi">
        <div className="panel">
          <SkeletonRows rows={5} />
        </div>
      </PageShell>
    );
  }

  if (!vacancy) {
    return (
      <PageShell title="Formasi tidak ditemukan">
        <p className="lede">
          Formasi tidak ada di data portal per {meta ? wita(meta.acquired_at) : 'data portal'}.
        </p>
        <p>
          <Link href="/cari">Kembali ke pencarian</Link>
        </p>
      </PageShell>
    );
  }

  const v = vacancy;
  const source = group ? SOURCES[group.source] : null;
  const info = statusFor(v.id);

  return (
    <PageShell
      title={titleCaps(v.jabatan)}
      headingInPage
      topbarBack={{ href: '/cari', label: 'Kembali ke pencarian' }}
    >
      <div className="page-head">
        <p className="detail-eyebrow">Detail formasi</p>
        <h1 className="detail-title">{titleCaps(v.jabatan)}</h1>
        <p className="lede">
          {v.instansi} · {v.jenis}
        </p>
        {info ? (
          <p className="status-line">
            <span className={`status status-${info.status}`}>{STATUS_LABEL[info.status]}</span>
            <span className="hint">
              Riwayat 2024: {number(info.peserta)} peserta SKD untuk {number(info.formasi)} kursi. {STATUS_RULE} Bukan
              prediksi 2026.
            </span>
          </p>
        ) : null}
      </div>
      <Banner />
      <Timeline compact />
      <CompareCheck vacancy={v} />

      <div className="detail-grid">
        <div className="detail-main">
          <section className="detail-stats" aria-label="Ringkasan formasi">
            <div className="mini-card">
              <p className="mini-label">Kebutuhan</p>
              <p className="mini-value">{number(v.jumlah)} kursi</p>
            </div>
            <div className="mini-card">
              <p className="mini-label">Rentang usia</p>
              <p className="mini-value">
                {v.usiaMin} sampai {v.usiaMax}
              </p>
              <p className="mini-sub">tahun</p>
            </div>
            <div className="mini-card">
              <p className="mini-label">Jenis formasi</p>
              <p className="mini-value">{v.jenis}</p>
              <p className="mini-sub">kode jabatan {v.jabatanKode}</p>
            </div>
            <div className="mini-card">
              <p className="mini-label">Lokasi</p>
              <p className="mini-value">{number(v.lokasi.length)} lokasi</p>
              <p className="mini-sub">{v.lokasi[0] ?? 'Tidak disebut portal'}</p>
            </div>
            <div className="mini-card">
              <p className="mini-label">Jenjang</p>
              <p className="mini-value">{jenjangLevels(v).join(', ') || 'Tidak disebut'}</p>
              <p className="mini-sub">{v.jenjang.join(', ') || 'Tidak disebut portal'}</p>
            </div>
            <div className="mini-card">
              <p className="mini-label">Penghasilan</p>
              <p className="mini-value">
                {v.gajiMin === null || v.gajiMax === null
                  ? 'Tidak tersedia'
                  : `Rp ${number(v.gajiMin)} – ${number(v.gajiMax)}`}
              </p>
              <p className="mini-sub">sesuai yang ditampilkan portal</p>
            </div>
          </section>

          <Placements rows={rows} vacancy={v} />
          <section className="detail-section" aria-labelledby="h-syarat">
            <h2 id="h-syarat">Persyaratan</h2>
            <p>SKB/CAT 2026: Belum terverifikasi dari pengumuman resmi</p>
            <p>TOEFL 2026: Belum terverifikasi dari pengumuman resmi</p>
            <p className="hint">Persyaratan berikut berasal dari portal.</p>
            {v.syarat.length === 0 ? (
              <p className="hint">Tidak disebut portal.</p>
            ) : (
              <ul className="requirements">
                {v.syarat.map((s, i) => (
                  <li key={`${s.text}-${i}`}>
                    <span className={s.mandatory ? 'req req-mandatory' : 'req req-optional'}>
                      {s.mandatory ? 'Wajib' : 'Opsional'}
                    </span>
                    <span className="req-text">{s.text}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section id="detail-formasi" className="detail-section" aria-labelledby="h-detail-info">
            <h2 id="h-detail-info">Informasi formasi</h2>
            <dl className="deflist">
              <dt>Instansi</dt>
              <dd>{v.instansi}</dd>
              <dt>Jabatan</dt>
              <dd>
                {v.jabatan} <span className="hint">(kode {v.jabatanKode})</span>
              </dd>
              <dt>Jenis formasi</dt>
              <dd>{v.jenis}</dd>
              <dt>Kebutuhan</dt>
              <dd>{number(v.jumlah)} kursi</dd>
              <dt>Rentang usia</dt>
              <dd>
                {v.usiaMin} sampai {v.usiaMax} tahun
              </dd>
              <dt>Lokasi</dt>
              <dd>
                <ul className="plain">
                  {v.lokasi.map((l) => (
                    <li key={l}>{l}</li>
                  ))}
                </ul>
              </dd>
              <dt>Pendidikan</dt>
              <dd>
                {v.pendidikan.length === 0 ? (
                  <span className="hint">Tidak disebut portal.</span>
                ) : (
                  v.pendidikan.map((t) => (
                    <span className="tag exact" key={t}>
                      {t}
                    </span>
                  ))
                )}
                {v.jenjang.length > 0 ? (
                  <p className="hint" style={{ marginTop: '0.35rem' }}>
                    Jenjang: {v.jenjang.join(', ')}
                  </p>
                ) : null}
              </dd>
              <dt>STR</dt>
              <dd>{v.butuhStr ? 'Butuh STR' : 'Tidak dinyatakan butuh STR'}</dd>
              <dt>Disabilitas</dt>
              <dd>
                {v.disabilitas === null
                  ? 'tidak disebut portal'
                  : v.disabilitas
                    ? 'Formasi tersedia untuk penyandang disabilitas'
                    : 'Tidak tersedia untuk penyandang disabilitas'}
              </dd>
              <dt>Penghasilan</dt>
              <dd>
                {v.gajiMin === null || v.gajiMax === null ? (
                  'Tidak tersedia di portal'
                ) : (
                  `Rp ${number(v.gajiMin)} sampai Rp ${number(v.gajiMax)}`
                )}
                <p className="hint">Penghasilan sesuai yang ditampilkan portal SSCASN; bukan take-home pay pasti</p>
              </dd>
              <dt>Portal resmi</dt>
              <dd>
                <a href="https://sscasn.bkn.go.id" rel="noopener noreferrer">
                  sscasn.bkn.go.id
                </a>
              </dd>
            </dl>
          </section>

          <section className="detail-section" aria-labelledby="h-deskripsi">
            <h2 id="h-deskripsi">Deskripsi jabatan</h2>
            <p>{v.jobdesc ?? 'Tidak tersedia di portal'}</p>
          </section>

          <section id="riwayat-2024" className="detail-section" aria-labelledby="h-riwayat-2024">
            <h2 id="h-riwayat-2024">Riwayat 2024</h2>
            {!group ? (
              <p>Data 2024 untuk formasi ini tidak tersedia di sumber yang kami punya.</p>
            ) : (
              <>
                <p className="hint">
                  Sumber {group.source}: {source?.instansi} · Tahap {source?.stage} · Tahun {source?.year}.
                  {group.source === 'H1'
                    ? ' Dokumen dari pemilik, belum ditautkan ke laman resmi.'
                    : ' Tersedia pada laman resmi instansi.'}
                </p>
                <p className="hint">
                  Populasi: {source?.population}. Tahap berbeda tidak dapat dibandingkan satu sama lain.
                </p>

                <div
                  className="table-scroll panel"
                  tabIndex={0}
                  role="region"
                  aria-label={`Tabel agregat ${group.id}`}
                >
                  <table>
                    <caption className="visually-hidden">Agregat kelompok {group.id}</caption>
                    <thead>
                      <tr>
                        <th scope="col">Ukuran</th>
                        <th scope="col">Nilai</th>
                      </tr>
                    </thead>
                    <tbody>
                      {Object.entries(group.counts).map(([k, v]) => (
                        <tr key={k}>
                          <th scope="row">{k.replace(/_/g, ' ')}</th>
                          <td>{number(v)}</td>
                        </tr>
                      ))}
                      {group.ratios
                        ? Object.entries(group.ratios).map(([k, v]) => (
                            <tr key={k}>
                              <th scope="row">{k.replace(/_/g, ' ')}</th>
                              <td>{number(v)}</td>
                            </tr>
                          ))
                        : null}
                    </tbody>
                  </table>
                </div>

                <h3>Nilai per jenis</h3>
                <div
                  className="table-scroll panel"
                  tabIndex={0}
                  role="region"
                  aria-label={`Tabel nilai per jenis ${group.id}`}
                >
                  <table>
                    <thead>
                      <tr>
                        <th scope="col">Jenis nilai</th>
                        <th scope="col">Jumlah</th>
                        <th scope="col">Median</th>
                        <th scope="col">Minimum</th>
                        <th scope="col">Maksimum</th>
                      </tr>
                    </thead>
                    <tbody>
                      {Object.entries(group.scores).map(([k, s]) => (
                        <tr key={k}>
                          <th scope="row">{k.replace(/_/g, ' ')}</th>
                          {isSuppressed(s) ? (
                            <td colSpan={4}>{SUPPRESSED_TEXT}</td>
                          ) : (
                            <>
                              <td>{number(s.n)}</td>
                              <td>{number(s.median)}</td>
                              <td>{number(s.min)}</td>
                              <td>{number(s.max)}</td>
                            </>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <h3>Nilai terakhir yang lolos tahap berikutnya</h3>
                <div
                  className="table-scroll panel"
                  tabIndex={0}
                  role="region"
                  aria-label={`Tabel nilai terakhir ${group.id}`}
                >
                  <table>
                    <thead>
                      <tr>
                        <th scope="col">Jenis</th>
                        <th scope="col">Jumlah</th>
                        <th scope="col">Nilai</th>
                      </tr>
                    </thead>
                    <tbody>
                      {Object.entries(group.selected_min).map(([k, s]) => (
                        <tr key={k}>
                          <th scope="row">{k.replace(/_/g, ' ')}</th>
                          <td>{number(s.n)}</td>
                          <td>{isSuppressed(s) ? SUPPRESSED_TEXT : number(s.value)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <p className="hint">
                  Nama unit dapat berubah antar tahun; hanya dicocokkan bila sama persis. 2024 bukan
                  prediksi 2026. Formasi, jumlah pelamar, dan soal berbeda.
                </p>
              </>
            )}
          </section>

          <ScoreInput groupId={group ? group.id : null} />

          <p>
            <Link href="/cari" className="back-link">
              <Icon name="arrowLeft" />
              Kembali ke pencarian
            </Link>
          </p>
        </div>

        <aside className="detail-side" aria-label="Ringkasan pendaftaran dan riwayat 2024">
          <CountdownCard />
          <section className="side-card" aria-labelledby="h-detail-riwayat">
            <h2 className="side-card-head" id="h-detail-riwayat">
              <span className="side-icon">
                <Icon name="history" size={18} />
              </span>
              Riwayat 2024
            </h2>
            {info ? (
              <>
                <p style={{ margin: '0 0 8px' }}>
                  <span className={`status status-${info.status}`}>{STATUS_LABEL[info.status]}</span>
                </p>
                <p className="side-stat-copy">
                  <strong>{number(info.peserta)}</strong> peserta SKD untuk <strong>{number(info.formasi)}</strong> kursi
                  pada 2024.
                </p>
                <a className="side-more" href="#riwayat-2024">
                  Lihat tabel 2024
                  <Icon name="arrowRight" size={14} />
                </a>
              </>
            ) : (
              <>
                <p className="side-stat-copy">
                  Belum ada data 2024 yang cocok persis untuk formasi ini.
                </p>
                <Link className="side-more" href="/riwayat-2024">
                  Pelajari data 2024
                  <Icon name="arrowRight" size={14} />
                </Link>
              </>
            )}
          </section>
        </aside>
      </div>
    </PageShell>
  );
}
