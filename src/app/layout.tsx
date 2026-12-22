import type { Metadata } from 'next';
import { Suspense } from 'react';
import './globals.css';
import Providers from '@/components/Providers';
import { GtmScript, GtmNoScript } from '@/components/analytics/GoogleTagManager';
import RouteTracker from '@/components/analytics/RouteTracker';
import Header from '@/components/layout/Header';
import Footer from '@/components/layout/Footer';
import CartDrawer from '@/components/layout/CartDrawer';
import WhatsAppButton from '@/components/ui/WhatsAppButton';
import NumberInputFix from '@/components/ui/NumberInputFix';

export const metadata: Metadata = {
  metadataBase: new URL('https://www.edgetech.com.bd'),
  title: { default: 'EdgeTechBD — CCTV, Security & IT Solutions', template: '%s | EdgeTechBD' },
  description: 'Bangladesh\'s premier destination for CCTV cameras, surveillance systems, networking, and IT solutions. Build your custom security package today.',
  keywords: ['CCTV', 'security camera', 'surveillance', 'Hikvision', 'Dahua', 'Bangladesh', 'EdgeTech', 'EdgeTechBD'],
  manifest: '/manifest.json',
  icons: {
    icon: [
      { url: '/logo.png' },
      { url: '/logo.png', type: 'image/png' },
    ],
    shortcut: '/logo.png',
    apple: '/logo.png',
  },
  openGraph: {
    title: 'EdgeTechBD — CCTV, Security & IT Solutions',
    description: 'Bangladesh\'s premier destination for CCTV cameras, surveillance systems, networking, and IT solutions. Build your custom security package today.',
    url: 'https://www.edgetech.com.bd',
    siteName: 'EdgeTechBD',
    images: [
      {
        url: '/logo.png',
        width: 800,
        height: 800,
        alt: 'EdgeTechBD Logo',
      },
    ],
    locale: 'en_BD',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'EdgeTechBD — CCTV, Security & IT Solutions',
    description: 'Bangladesh\'s premier destination for CCTV cameras, surveillance systems, networking, and IT solutions.',
    images: ['/logo.png'],
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="light" data-scroll-behavior="smooth">
      <body>
        <GtmNoScript />
        <GtmScript />
        <Suspense fallback={null}>
          <RouteTracker />
        </Suspense>
        <Providers>
          <NumberInputFix />
          <Header />
          <CartDrawer />
          <main>{children}</main>
          <Footer />
          <WhatsAppButton />
        </Providers>
      </body>
    </html>
  );
}
