import type { Metadata } from 'next';
import { pageMetadata, toLocale } from '@/lib/seo';

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  return pageMetadata({
    title: 'Return and refund policy',
    description: 'How to return a product to EdgeTechBD and when refunds are paid.',
    path: '/refund-policy',
    locale: toLocale(lang),
  });
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
