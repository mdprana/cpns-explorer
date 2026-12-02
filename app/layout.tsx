import type { ReactNode } from 'react';
import localFont from 'next/font/local';
import './globals.css';
import { FeedProvider } from './feed-provider.tsx';

const albert = localFont({
  src: './fonts/albert-sans-latin.woff2',
  weight: '100 900',
  style: 'normal',
  display: 'swap',
  variable: '--font-albert',
});

const caveat = localFont({
  src: './fonts/caveat-latin.woff2',
  weight: '400',
  style: 'normal',
  display: 'swap',
  variable: '--font-caveat',
});

export const metadata = {
  title: 'CPNS Explorer',
  description: 'Telusuri formasi CPNS SSCASN berdasarkan jurusan pendidikan. Tidak berafiliasi dengan BKN.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id" className={`${albert.variable} ${caveat.variable}`} suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: "try{if(localStorage.getItem('cpns-nav')==='collapsed')document.documentElement.dataset.nav='collapsed'}catch(e){}",
          }}
        />
      </head>
      <body>
        <FeedProvider>{children}</FeedProvider>
      </body>
    </html>
  );
}