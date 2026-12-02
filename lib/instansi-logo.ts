/** Logo instansi, disimpan lokal di public/logos (sumber: Wikimedia Commons). Key = nama instansi persis seperti di feed BKN. */
export const INSTANSI_LOGO: Record<string, string> = {
  'Badan Gizi Nasional': '/logos/badan-gizi-nasional.png',
  'Badan Intelijen Negara': '/logos/badan-intelijen-negara.png',
  'Badan Pemeriksa Keuangan': '/logos/badan-pemeriksa-keuangan.png',
  'Badan Pengawasan Keuangan dan Pembangunan': '/logos/badan-pengawasan-keuangan-dan-pembanguna.png',
  'Badan Pusat Statistik': '/logos/badan-pusat-statistik.png',
  'Badan Siber dan Sandi Negara': '/logos/badan-siber-dan-sandi-negara.png',
  'Kejaksaan Republik Indonesia': '/logos/kejaksaan-republik-indonesia.png',
  'Kementerian Agama': '/logos/kementerian-agama.png',
  'Kementerian Hak Asasi Manusia': '/logos/kementerian-hak-asasi-manusia.png',
  'Kementerian Hukum': '/logos/kementerian-hukum.png',
  'Kementerian Imigrasi dan Pemasyarakatan': '/logos/kementerian-imigrasi-dan-pemasyarakatan.png',
  'Kementerian Kehutanan': '/logos/kementerian-kehutanan.png',
  'Kementerian Kelautan dan Perikanan': '/logos/kementerian-kelautan-dan-perikanan.png',
  'Kementerian Kependudukan Dan Pembangunan Keluarga/Badan Kependudukan Dan Keluarga Berencana Nasional': '/logos/kementerian-kependudukan-dan-pembangunan.png',
  'Kementerian Kesehatan': '/logos/kementerian-kesehatan.png',
  'Kementerian Keuangan': '/logos/kementerian-keuangan.png',
  'Kementerian Koperasi': '/logos/kementerian-koperasi.png',
  'Kementerian Luar Negeri': '/logos/kementerian-luar-negeri.png',
  'Kementerian Pendidikan Dasar dan Menengah': '/logos/kementerian-pendidikan-dasar-dan-menenga.png',
  'Kementerian Pertanian': '/logos/kementerian-pertanian.png',
  'Kepolisian Negara': '/logos/kepolisian-negara.png',
  'Mahkamah Agung RI': '/logos/mahkamah-agung-ri.png',
};

export function getInstansiLogo(instansi: string): string | undefined {
  return INSTANSI_LOGO[instansi];
}
