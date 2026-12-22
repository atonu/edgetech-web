import type { Metadata } from 'next';
import { pageMetadata, toLocale } from '@/lib/seo';

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  return pageMetadata({
    title: 'CCTV installation and IT services',
    description: 'CCTV installation, networking and IT support from EdgeTechBD engineers in Bangladesh.',
    path: '/services',
    locale: toLocale(lang),
  });
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
