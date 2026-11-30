import { Suspense } from 'react';
import { PageShell } from './shell.tsx';
import { SearchClient } from './search-client.tsx';

export const metadata = {
  title: 'CPNS explorer',
  description:
    'Telusuri formasi CPNS SSCASN berdasarkan jurusan pendidikan. Tidak berafiliasi dengan BKN.',
};

export default function Home() {
  return (
    <PageShell
      title="Cari formasi CPNS"
      lede="Ketik jurusan pendidikan, lalu saring formasi yang menerimanya di portal SSCASN. Semua angka berasal dari data portal, bukan perkiraan."
    >
      <Suspense fallback={<p className="hint">Memuat penyaring…</p>}>
        <SearchClient />
      </Suspense>
    </PageShell>
  );
}
