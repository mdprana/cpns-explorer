'use client';

import Link from 'next/link';
import { use, useMemo, useState } from 'react';
import { useFeed } from '../../feed-provider.tsx';
import { CompareCheck } from '../../compare.tsx';
import { filterPlacements, groupFormasi, groupKey } from '../../../lib/formasi.ts';
import type { Vacancy } from '../../../lib/wire.ts';
import { PageShell } from '../../shell.tsx';
import { Timeline } from '../../timeline.tsx';
import { ErrorBox, number } from '../../components.ts';
import { SOURCES, groupById, isSuppressed, lookupHistory } from '../../../lib/history.ts';
import { wita } from '../../../lib/banner.ts';
import { Icon } from '../../icons.tsx';
import { Chip, InstansiTile, SkeletonRows, gajiRange, jenjangChips, skbTone } from '../../ui.tsx';
import { SKB_UNOFFICIAL_NOTE, skbFor, skbStatusLabel } from '../../skb.ts';
import { STATUS_LABEL, STATUS_RULE, statusFor } from '../../../lib/status.ts';
import { titleCaps } from '../../../lib/format.ts';
import { compareSkd, parseScores, thresholds, type Part } from '../../../lib/score.ts';

const SUPPRESSED_TEXT = 'jumlah terlalu kecil untuk ditampilkan';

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

const PAGE = 20;

/** "Penempatan 2026": searchable, grouped by the unit under the instansi, each row shows its seat count. */
function Placements({ rows, vacancy }: { rows: Vacancy[]; vacancy: Vacancy }) {
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const groups = useMemo(() => groupFormasi(rows).groups, [rows]);
  const group = groups.get(groupKey(vacancy))!;
  const matches = filterPlacements(group.rows, query);
  const visible = matches.slice(page * PAGE, page * PAGE + PAGE);
  const byUnit = new Map<string, Vacancy[]>();
  for (const v of visible) {
    const unit = v.lokasi[1] ?? v.lokasi[0] ?? 'Lokasi tidak disebut portal';
    byUnit.set(unit, [...(byUnit.get(unit) ?? []), v]);
  }
  return <section className="detail-card" aria-labelledby="placements-heading">
    <h2 id="placements-heading">Penempatan 2026</h2>
    <p className="hint">{number(group.seats)} kursi di {number(group.rows.length)} penempatan. Total seluruh kelompok, tidak mengikuti pencarian di bawah.</p>
    <div className="field">
      <label htmlFor="placement-search">Cari lokasi, pendidikan, atau jenis</label>
      <input id="placement-search" type="search" value={query} onChange={(e) => { setQuery(e.target.value); setPage(0); }} />
    </div>
    <p className="hint" role="status">{number(matches.length)} dari {number(group.rows.length)} penempatan cocok, {number(matches.reduce((sum, v) => sum + v.jumlah, 0))} kursi.</p>
    {!matches.length && <p>Tidak ada penempatan cocok. <button type="button" className="btn btn-secondary btn-sm" onClick={() => { setQuery(''); setPage(0); }}>Hapus pencarian</button></p>}
    {[...byUnit].map(([unit, list]) => <div className="pl-group" key={unit}>
      <h3 className="pl-unit">{unit}</h3>
      <ul className="placement-list">{list.map((v) => <li key={v.id}>
        <div className="pl-main">
          <Link href={`/formasi/${v.id}`}>{v.lokasi.slice(2).join(' / ') || v.lokasi[0] || 'Lokasi tidak disebut portal'}</Link>{' '}
          {v.id === vacancy.id && <Chip tone="neutral">Sedang dibuka</Chip>}
          <p className="hint">{v.pendidikan.join(', ') || 'Pendidikan tidak disebut portal'} · {v.jenis}</p>
        </div>
        <span className="pl-seats"><strong>{number(v.jumlah)}</strong> kursi</span>
      </li>)}</ul>
    </div>)}
    {matches.length > PAGE && <div className="pl-pager"><button type="button" className="btn btn-secondary btn-sm" disabled={page === 0} onClick={() => setPage(page - 1)}>Sebelumnya</button> <span>Halaman {page + 1} dari {Math.ceil(matches.length / PAGE)}</span> <button type="button" className="btn btn-secondary btn-sm" disabled={(page + 1) * PAGE >= matches.length} onClick={() => setPage(page + 1)}>Berikutnya</button></div>}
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
  const grp = groupFormasi(rows).groups.get(groupKey(v))!;
  const skb = skbFor(v.instansi);

  return (
    <PageShell
      title={titleCaps(v.jabatan)}
      headingInPage
      statusExtra={<Timeline compact />}
      topbarBack={{ href: '/cari', label: 'Kembali ke pencarian' }}
    >
      <section className="detail-hero" aria-labelledby="detail-title">
        <InstansiTile instansi={v.instansi} size={64} />
        <div className="dh-text">
          <p className="detail-eyebrow">Detail formasi</p>
          <h1 className="detail-title" id="detail-title">{titleCaps(v.jabatan)}</h1>
          <p className="lede">{v.instansi}</p>
        </div>
        <div className="dh-side">
          <p className="vac-quota dh-quota">
            <span className="vac-quota-n">{number(grp.seats)}</span>
            <span className="vac-quota-l">kuota 2026</span>
          </p>
          <CompareCheck groupKey={groupKey(v)} label={`${titleCaps(v.jabatan)}, ${v.instansi}`} long />
        </div>
        <div className="vac-chips dh-chips">
          {jenjangChips(grp.rows).map((l) => <Chip key={l.label} tone={l.tone}>{l.label}</Chip>)}
          {gajiRange(grp.rows) ? <Chip tone="green">{gajiRange(grp.rows)}</Chip> : null}
          <Chip tone="neutral">{Math.min(...grp.rows.map((r) => r.usiaMin))}-{Math.max(...grp.rows.map((r) => r.usiaMax))} th</Chip>
          <Chip tone="neutral">{number(grp.rows.length)} penempatan</Chip>
        </div>
        {info ? (
          <p className="status-line dh-status">
            <span className={`status status-${info.status}`}>{STATUS_LABEL[info.status]}</span>
            <span className="hint">
              Riwayat 2024: {number(info.peserta)} peserta SKD untuk {number(info.formasi)} kursi. {STATUS_RULE} Bukan
              prediksi 2026.
            </span>
          </p>
        ) : null}
      </section>

      <div className="detail-grid">
        <div className="detail-main">
          <section className="detail-card skb-box" data-status={skb.status} aria-labelledby="h-skb">
            <h2 id="h-skb">Info SKB</h2>
            <div className="vac-chips">
              {skb.types.map((t) => <Chip key={t} tone={skbTone(t)}>{t}</Chip>)}
              <Chip tone={skb.status === 'belum-resmi' ? 'amber' : skb.status === 'resmi' ? 'green' : 'neutral'}>{skbStatusLabel(skb.status)}</Chip>
            </div>
            {skb.status === 'belum-resmi' ? <p className="skb-warn">{SKB_UNOFFICIAL_NOTE}</p> : null}
            {skb.status === 'belum-ada' ? <p className="hint">Belum ada info SKB untuk instansi ini. Cek pengumuman instansi.</p> : null}
            {skb.source ? <p className="hint">Sumber: {skb.source}.{skb.status === 'resmi' ? ' Tetap cek pengumuman instansi untuk perubahan.' : ''}</p> : null}
            <p className="hint"><strong>Bukan verifikasi resmi.</strong> Selalu cocokkan dengan pengumuman instansi.</p>
            <p className="hint">Jadwal per instansi ada di <Link href="/#jadwal-seleksi">linimasa seleksi</Link>.</p>
          </section>
          <Placements rows={rows} vacancy={v} />

          <section className="detail-section" aria-labelledby="h-syarat">
            <h2 id="h-syarat">Persyaratan</h2>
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

      </div>
    </PageShell>
  );
}
