import { Suspense } from 'react';
import { PageShell } from '../shell.tsx';
import { Timeline } from '../timeline.tsx';
import { CariSubtitle, SearchClient } from '../search-client.tsx';

export const metadata = {
  title: 'Cari formasi CPNS 2026 | CPNS Explorer',
  description:
    'Telusuri formasi CPNS SSCASN berdasarkan jurusan pendidikan. Tidak berafiliasi dengan BKN.',
};

export default function Cari() {
  return (
    <PageShell title="Formasi CPNS" subtitle={<CariSubtitle />}>
      <Timeline compact />
      <Suspense fallback={<p className="hint empty" role="status">Memuat penyaring.</p>}>
        <SearchClient />
      </Suspense>
    </PageShell>
  );
}
