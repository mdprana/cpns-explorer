import Link from 'next/link';
import { PageShell } from '../shell.tsx';
import { number } from '../components.ts';
import { GROUPS, SOURCES, isSuppressed } from '../../lib/history.ts';

const SUPPRESSED_TEXT = 'jumlah terlalu kecil untuk ditampilkan';

export const metadata = { title: 'Riwayat 2024 — CPNS explorer' };

export default function Riwayat() {
  const bySource = new Map<string, typeof GROUPS>();
  for (const g of GROUPS) {
    const list = bySource.get(g.source) ?? [];
    list.push(g);
    bySource.set(g.source, list);
  }

  return (
    <PageShell title="Riwayat 2024">
      <div className="page-head">
        <h1>Riwayat 2024 (tidak dicocokkan ke formasi 2026)</h1>
        <p className="lede">
          Agregat per kelompok formasi dari sumber resmi instansi. Halaman ini menampilkan seluruh kelompok yang
          dipublikasikan, bukan hanya yang cocok ke formasi 2026.
        </p>
      </div>
      <p className="hint">
        Cakupan: 2024 saja, 3 instansi. Nilai dengan jumlah terlalu kecil tidak ditampilkan.
      </p>

      {[...bySource.entries()].map(([source, groups]) => {
        const meta = SOURCES[source];
        return (
          <section key={source}>
            <h2>
              {source}: {meta.instansi}
            </h2>
            <p className="hint">
              Tahap: {meta.stage} · Tahun {meta.year} · Populasi: {meta.population}.
              {source === 'H1'
                ? ' Dokumen dari pemilik, belum ditautkan ke laman resmi.'
                : meta.url
                  ? ' Tersedia pada laman resmi instansi.'
                  : ''}
            </p>
            {meta.url ? (
              <p className="hint">
                <a href={meta.url} rel="noopener noreferrer">
                  Dokumen resmi instansi
                </a>
              </p>
            ) : null}

            {groups.map((g) => (
              <article key={g.id}>
                <h3>
                  {g.jabatan} ({g.jenis_formasi}) — {g.instansi}
                </h3>
                {g.lokasi_label ? <p className="hint">{g.lokasi_label}</p> : null}
                <div
                  className="table-scroll panel"
                  tabIndex={0}
                  role="region"
                  aria-label={`Tabel agregat ${g.id}`}
                >
                  <table>
                    <caption className="visually-hidden">Agregat kelompok {g.id}</caption>
                    <thead>
                      <tr>
                        <th scope="col">Ukuran</th>
                        <th scope="col">Nilai</th>
                      </tr>
                    </thead>
                    <tbody>
                      {Object.entries(g.counts).map(([k, v]) => (
                        <tr key={k}>
                          <th scope="row">{k.replace(/_/g, ' ')}</th>
                          <td>{number(v)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div
                  className="table-scroll panel"
                  tabIndex={0}
                  role="region"
                  aria-label={`Tabel nilai per jenis ${g.id}`}
                >
                  <table>
                    <caption className="visually-hidden">Nilai per jenis pada kelompok {g.id}</caption>
                    <thead>
                      <tr>
                        <th scope="col">Jenis nilai</th>
                        <th scope="col">Jumlah</th>
                        <th scope="col">Median</th>
                        <th scope="col">Minimum</th>
                        <th scope="col">Maksimum</th>
                        <th scope="col">Estimasi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {Object.entries(g.scores).map(([k, s]) => (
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
                          <td>{s.estimated ? 'perkiraan' : '-'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div
                  className="table-scroll panel"
                  tabIndex={0}
                  role="region"
                  aria-label={`Tabel nilai terakhir ${g.id}`}
                >
                  <table>
                    <caption className="visually-hidden">Nilai terakhir yang lolos pada kelompok {g.id}</caption>
                    <thead>
                      <tr>
                        <th scope="col">Jenis</th>
                        <th scope="col">Jumlah</th>
                        <th scope="col">Nilai</th>
                      </tr>
                    </thead>
                    <tbody>
                      {Object.entries(g.selected_min).map(([k, s]) => (
                        <tr key={k}>
                          <th scope="row">{k.replace(/_/g, ' ')}</th>
                          <td>{number(s.n)}</td>
                          <td>{isSuppressed(s) ? SUPPRESSED_TEXT : number(s.value)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </article>
            ))}
          </section>
        );
      })}

      <p className="hint">
        2024 bukan prediksi 2026. Formasi, jumlah pelamar, dan soal berbeda. Rasio peserta pada H1
        berasal dari peserta setelah seleksi administrasi, bukan jumlah pelamar.
      </p>
      <p>
        <Link href="/cari">Kembali ke pencarian</Link>
      </p>
    </PageShell>
  );
}
