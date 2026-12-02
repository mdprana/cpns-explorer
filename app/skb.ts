export type SkbStatus = 'resmi' | 'belum-resmi' | 'belum-ada';
export type SkbInfo = { types: string[]; status: SkbStatus; source: string };

export const SKB_UNOFFICIAL_NOTE =
  'Info SKB ini dari sumber tidak resmi (infografis) dan belum dicocokkan dengan pengumuman instansi, jadi bisa berubah.';

/**
 * Third-party recruitment dashboard annotations, not independently verified.
 * Role-specific requirements may differ.
 */
const SKB = new Map<string, SkbInfo>([
  ["Badan Gizi Nasional", { types: [], status: 'belum-ada', source: "" }],
  ["Badan Intelijen Negara", { types: ['Samapta/tes fisik', 'Psikotes', 'Tes kesehatan'], status: 'belum-resmi', source: "Infografis tidak resmi" }],
  ["Kementerian Kependudukan Dan Pembangunan Keluarga/Badan Kependudukan Dan Keluarga Berencana Nasional", { types: ['SKB CAT'], status: 'belum-resmi', source: "Infografis tidak resmi" }],
  ["Badan Pemeriksa Keuangan", { types: ['SKB CAT', 'Psikotes', 'Wawancara', 'Tes kesehatan'], status: 'belum-resmi', source: "Rujukan pihak ketiga, belum diverifikasi: BPK.pdf (Pengumuman CPNS BPK 2026, bagian Seleksi Kompetensi Bidang)" }],
  ["Badan Pengawasan Keuangan dan Pembangunan", { types: ['SKB CAT', 'Psikotes', 'Wawancara'], status: 'belum-resmi', source: "Rujukan pihak ketiga, belum diverifikasi: BPKP PENGUMUMAN.pdf" }],
  ["Badan Pusat Statistik", { types: ['SKB CAT', 'Psikotes', 'Wawancara'], status: 'belum-resmi', source: "Infografis tidak resmi" }],
  ["Badan Siber dan Sandi Negara", { types: ['SKB CAT', 'Psikotes', 'Tes kesehatan'], status: 'belum-resmi', source: "Rujukan pihak ketiga, belum diverifikasi: CPNS BSSN.pdf (Pengumuman CPNS BSSN 2026, bagian Seleksi Kompetensi Bidang)" }],
  ["Kementerian Imigrasi dan Pemasyarakatan", { types: [], status: 'belum-ada', source: "" }],
  ["Kejaksaan Republik Indonesia", { types: ['SKB CAT', 'Psikotes', 'Wawancara', 'Tes kesehatan'], status: 'belum-resmi', source: "Rujukan pihak ketiga, belum diverifikasi: KEJAKSAAN PENGUMUMAN.pdf (bagian VII.C SKB; persetujuan MenPANRB B/5931/M.SM.01.00/2026)" }],
  ["Kementerian Agama", { types: ['SKB CAT', 'Wawancara', 'Moderasi beragama'], status: 'belum-resmi', source: "Infografis tidak resmi" }],
  ["Kementerian Pendidikan Dasar dan Menengah", { types: ['SKB CAT'], status: 'belum-resmi', source: "Infografis tidak resmi" }],
  ["Kementerian Hak Asasi Manusia", { types: [], status: 'belum-ada', source: "" }],
  ["Kementerian Kehutanan", { types: ['SKB CAT', 'SKB non-CAT sesuai formasi'], status: 'belum-resmi', source: "Infografis tidak resmi" }],
  ["Kementerian Kesehatan", { types: ['SKB CAT'], status: 'belum-resmi', source: "Infografis tidak resmi" }],
  ["Kementerian Keuangan", { types: ['SKB CAT', 'Samapta/tes fisik', 'Psikotes', 'Wawancara', 'Tes kesehatan'], status: 'belum-resmi', source: "Infografis tidak resmi" }],
  ["Kementerian Koperasi", { types: ['SKB CAT'], status: 'belum-resmi', source: "Infografis tidak resmi" }],
  ["Kementerian Hukum", { types: ['SKB CAT'], status: 'belum-resmi', source: "Rujukan pihak ketiga, belum diverifikasi: Kemenkum.pdf (bagian Seleksi Kompetensi Bidang dan Sistem Kelulusan)" }],
  ["Kementerian Pertanian", { types: ['SKB CAT'], status: 'belum-resmi', source: "Infografis tidak resmi" }],
  ["Kementerian Luar Negeri", { types: ['SKB CAT', 'Wawancara', 'Tes kesehatan', 'Tes bahasa asing'], status: 'belum-resmi', source: "Infografis tidak resmi" }],
  ["Kementerian Kelautan dan Perikanan", { types: ['SKB CAT', 'Psikotes'], status: 'belum-resmi', source: "Infografis tidak resmi" }],
  ["Mahkamah Agung RI", { types: ['SKB CAT', 'SKB non-CAT sesuai formasi'], status: 'belum-resmi', source: "Infografis tidak resmi" }],
  ["Kepolisian Negara", { types: ['SKB CAT', 'Psikotes', 'Tes kesehatan'], status: 'belum-resmi', source: "Rujukan pihak ketiga, belum diverifikasi: CPNS Polri.pdf (slide tahapan seleksi)" }],
]);

const NONE: SkbInfo = { types: [], status: 'belum-ada', source: '' };

export function skbFor(instansi: string): SkbInfo {
  return SKB.get(instansi) ?? NONE;
}

export function skbStatusLabel(status: SkbStatus): string {
  return status === 'belum-resmi' ? 'Info SKB belum resmi' : status === 'resmi' ? 'SKB sesuai pengumuman instansi' : 'Info SKB belum ada';
}

/** Distinct SKB types across the map, for the "Jenis SKB" filter. */
export function skbTypeOptions(): string[] {
  return [...new Set([...SKB.values()].flatMap((k) => k.types))].sort((a, b) => a.localeCompare(b, 'id'));
}
