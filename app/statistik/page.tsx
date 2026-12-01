import { PageShell } from '../shell.tsx';
import { StatistikClient } from './statistik-client.tsx';

export const metadata = {
  title: 'Statistik formasi CPNS 2026 | CPNS Explorer',
  description: 'Kursi per instansi, jenjang pendidikan, dan jabatan terbanyak, dihitung dari data portal SSCASN.',
};

export default function Statistik() {
  return (
    <PageShell title="Statistik formasi CPNS 2026">
      <StatistikClient />
    </PageShell>
  );
}