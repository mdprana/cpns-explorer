import type { ReactNode } from 'react';
import localFont from 'next/font/local';
import './globals.css';
import { FeedProvider } from './feed-provider.tsx';

const inter = localFont({
  src: './fonts/inter-latin.woff2',
  weight: '400 600',
  style: 'normal',
  display: 'swap',
  variable: '--font-inter',
});

export const metadata = {
  title: 'CPNS explorer',
  description: 'Telusuri formasi CPNS SSCASN berdasarkan jurusan pendidikan. Tidak berafiliasi dengan BKN.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id" className={inter.variable}>
      <body>
        <FeedProvider>{children}</FeedProvider>
      </body>
    </html>
  );
}
