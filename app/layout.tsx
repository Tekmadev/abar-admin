import './globals.css';

import type { Metadata, Viewport } from 'next';
import { Inter, Nunito } from 'next/font/google';
import { connection } from 'next/server';
import type { ReactNode } from 'react';

// Fetched when the panel is built, so no browser asks Google for them.
const nunito = Nunito({ subsets: ['latin'], weight: ['700', '800'], variable: '--font-nunito' });
const inter = Inter({ subsets: ['latin'], weight: ['400', '600'], variable: '--font-inter' });

export const metadata: Metadata = {
  title: { default: 'Abar admin', template: '%s · Abar admin' },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: '#FAF6F0', viewportFit: 'cover' };

export default async function RootLayout({ children }: { children: ReactNode }) {
  // Every page is made for its request: its scripts carry that request's number (proxy.ts).
  await connection();
  return (
    <html lang="en" className={`${nunito.variable} ${inter.variable}`}>
      <body>{children}</body>
    </html>
  );
}
