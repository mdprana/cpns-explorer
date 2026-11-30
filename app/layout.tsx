import type { ReactNode } from 'react';
import './globals.css';
import { FeedProvider } from './feed-provider.tsx';

export const metadata = {
  title: 'CPNS explorer',
  description: 'Telusuri formasi CPNS SSCASN berdasarkan jurusan pendidikan. Tidak berafiliasi dengan BKN.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
      <body>
        <FeedProvider>{children}</FeedProvider>
      </body>
    </html>
  );
}
