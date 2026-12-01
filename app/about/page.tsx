import Link from 'next/link';
import { PageShell } from '../shell.tsx';

export const metadata = { title: 'Tentang — CPNS explorer' };

export default function About() {
  return (
    <PageShell title="Tentang">
      <div className="page-head">
        <h1>Tentang CPNS explorer</h1>
        <p className="lede">
          Pencarian formasi CPNS dari portal SSCASN, dengan konteks nilai 2024 hanya untuk formasi yang cocok persis.
        </p>
      </div>
      <h2>Sumber data</h2>
      <ul className="plain">
        <li>
          Formasi terkini: portal SSCASN (satu alamat tetap). Data diambil satu kali lalu disimpan
          sebagai salinan; salinan bawaan dipakai saat pembaruan otomatis belum berhasil.
        </li>
        <li>
          Riwayat 2024: kumpulan agregat dari 3 instansi (Kemenkeu, Mahkamah Agung, Pemerintah
          Provinsi Kepulauan Bangka Belitung), bukan data nasional.
        </li>
        <li>
          Dokumen pihak ketiga (deck presentasi dan ringkasan rasio) pernah dilihat namun tidak
          dipakai: tidak ada metode maupun cap waktu yang bisa diperiksa.
        </li>
      </ul>

      <h2>Cakupan</h2>
      <ul className="plain">
        <li>
          Data portal di sini adalah sebagian dari 154.052 alokasi nasional, 16 instansi, 7.243
          baris CPNS.
        </li>
        <li>Riwayat 2024 mencakup 3 instansi dan 1 tahun saja: 99 kelompok agregat.</li>
        <li>
          Hanya 2 baris formasi 2026 punya pasangan 2024 yang cocok persis. Nama unit yang berubah
          antar tahun tidak ditebak.
        </li>
        <li>Formasi PPPK tidak termasuk cakupan MVP ini.</li>
      </ul>

      <h2>Metode</h2>
      <ul className="plain">
        <li>
          Pencarian jurusan memakai pencocokan kata utuh pada token pendidikan yang tampil di portal.
          Tidak ada tabel sinonim atau kesetaraan antar jenjang.
        </li>
        <li>
          Saringan memuat instansi, jabatan, lokasi, jenis formasi, dan usia. Nilai yang tidak dikenal
          diabaikan dan dibuang dari URL.
        </li>
        <li>
          Data dikirim dalam format kamus kolom (WireFeed) lalu divalidasi penuh di sisi klien
          sebelum satu baris pun ditampilkan.
        </li>
        <li>
          Data 2024 hanya ditampilkan bila pencocokan nama instansi, kode jabatan, jenis formasi, dan
          label lokasi sama persis. Grup dengan kurang dari 3 nilai disembunyikan.
        </li>
      </ul>

      <h2>Batasan yang perlu dibaca</h2>
      <ul className="plain">
        <li>2024 bukan prediksi 2026. Formasi, jumlah pelamar, dan soal berbeda.</li>
        <li>
          Situs ini tidak memberi angka prediksi kelulusan, peringkat, atau jaminan hasil. Hanya
          perbandingan terhadap median dan nilai terendah yang masuk tahap berikutnya, itupun hanya
          untuk kelompok 2024 yang cocok persis.
        </li>
        <li>
          Nilai ambang batas yang ditampilkan merujuk KepmenPAN-RB 321/2024 untuk formasi UMUM; jenis
          formasi lain punya ambang batas sendiri.
        </li>
        <li>
          Baris yang tidak lolos validasi dilewati dan jumlahnya dicantumkan pada pemberitahuan
          (&quot;N baris dilewati karena tidak valid&quot;). Halaman error muncul ketika data portal
          tidak dapat diambil atau baris tidak valid melebihi 1% dari total.
        </li>
      </ul>

      <h2>Privasi</h2>
      <ul className="plain">
        <li>
          Tidak ada akun, tanpa penyimpanan nilai yang Anda masukkan. Nilai SKD hanya hidup di tab
          browser Anda dan tidak dikirim ke server mana pun.
        </li>
        <li>Tidak ada analitik pihak ketiga di situs ini.</li>
      </ul>

      <h2>Penafian</h2>
      <p>
        Situs ini informasional dan tidak berafiliasi dengan, tidak didukung, dan tidak dioperasikan
        oleh BKN atau instansi pemerintah mana pun. Selalu verifikasi ke portal SSCASN resmi
        (sscasn.bkn.go.id) sebelum mengambil keputusan.
      </p>
      <p>
        <Link href="/cari">Kembali ke pencarian</Link>
      </p>
    </PageShell>
  );
}
