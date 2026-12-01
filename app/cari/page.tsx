import { Suspense } from 'react';
import { PageShell } from '../shell.tsx';
import { SearchClient } from '../search-client.tsx';

export const metadata = {
  title: 'Cari formasi CPNS 2026 | CPNS explorer',
  description:
    'Telusuri formasi CPNS SSCASN berdasarkan jurusan pendidikan. Tidak berafiliasi dengan BKN.',
};

export default function Cari() {
  return (
    <PageShell title="Cari formasi" wide>
      <h1 className="visually-hidden">Cari formasi CPNS</h1>
      <Suspense fallback={<p className="hint empty" role="status">Memuat penyaring.</p>}>
        <SearchClient />
      </Suspense>
    </PageShell>
  );
}
