'use client';

import Link from 'next/link';
import { use, useMemo, useState } from 'react';
import { useFeed } from '../../feed-provider.tsx';
import { PageShell } from '../../shell.tsx';
import { BannerView, ErrorBox, number } from '../../components.ts';
import { SOURCES, groupById, isSuppressed, lookupHistory } from '../../../lib/history.ts';
import { wita } from '../../../lib/banner.ts';
import { Icon } from '../../icons.tsx';
import { CountdownCard, SkeletonRows, StatCard } from '../../ui.tsx';
import { STATUS_LABEL, STATUS_RULE, statusFor } from '../../../lib/status.ts';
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
        <h1 className="visually-hidden">Detail formasi</h1>
        <div className="panel">
          <SkeletonRows rows={5} />
        </div>
      </PageShell>
    );
  }

  if (!vacancy) {
    return (
      <PageShell title="Detail formasi">
        <h1>Formasi tidak ditemukan</h1>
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
    <PageShell title="Detail formasi">
      <Link href="/cari" className="back-link">
        <Icon name="arrowLeft" />
        Kembali ke pencarian
      </Link>
      <div className="page-head">
        <h1>{v.jabatan}</h1>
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

      <section className="detail-stats" aria-label="Ringkasan formasi">
        <StatCard tone="orange" icon="seat" label="Kebutuhan" value={`${number(v.jumlah)} kursi`} />
        <StatCard tone="blue" icon="calendar" label="Rentang usia" value={`${v.usiaMin} sampai ${v.usiaMax}`} sub="tahun" />
        <StatCard tone="green" icon="briefcase" label="Jenis formasi" value={v.jenis} sub={`kode jabatan ${v.jabatanKode}`} />
        <StatCard tone="purple" icon="pin" label="Lokasi" value={`${number(v.lokasi.length)} lokasi`} sub={v.lokasi[0]} />
      </section>
      <div style={{ marginBottom: 24, maxWidth: 420 }}>
        <CountdownCard />
      </div>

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

      <h2>Deskripsi jabatan</h2>
      <p>{v.jobdesc ?? 'Tidak tersedia di portal'}</p>

      <h2>Persyaratan</h2>
      {v.syarat.length === 0 ? (
        <p className="hint">Tidak disebut portal.</p>
      ) : (
        <ol className="requirements">
          {v.syarat.map((s, i) => (
            <li key={`${s.text}-${i}`}>
              {s.text}
              {s.mandatory ? '' : ' (opsional)'}
            </li>
          ))}
        </ol>
      )}

      <h2>Riwayat 2024</h2>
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

      <ScoreInput groupId={group ? group.id : null} />

      <p>
        <Link href="/cari" className="back-link">
          <Icon name="arrowLeft" />
          Kembali ke pencarian
        </Link>
      </p>
    </PageShell>
  );
}
