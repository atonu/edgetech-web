import type { Metadata } from 'next';
import { pageMetadata, toLocale } from '@/lib/seo';

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  return pageMetadata({
    title: 'About us',
    description: 'EdgeTechBD supplies CCTV, networking and IT equipment from Mirpur-2, Dhaka.',
    path: '/about',
    locale: toLocale(lang),
  });
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
