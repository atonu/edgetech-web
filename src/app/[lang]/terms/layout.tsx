import type { Metadata } from 'next';
import { pageMetadata, toLocale } from '@/lib/seo';

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  return pageMetadata({
    title: 'Terms and conditions',
    description: 'The terms for buying from EdgeTechBD.',
    path: '/terms',
    locale: toLocale(lang),
  });
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
