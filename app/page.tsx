import { PageShell } from './shell.tsx';
import { HomeClient } from './home-client.tsx';

export const metadata = {
  title: 'CPNS explorer — formasi CPNS 2026 dari portal SSCASN',
  description:
    'Cari formasi CPNS 2026 menurut jurusan pendidikan, dengan konteks riwayat 2024 untuk formasi yang cocok persis. Tidak berafiliasi dengan BKN.',
};

export default function Home() {
  return (
    <PageShell title="Beranda" wide>
      <HomeClient />
    </PageShell>
  );
}
