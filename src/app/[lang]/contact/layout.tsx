import type { Metadata } from 'next';
import { pageMetadata, toLocale } from '@/lib/seo';

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  return pageMetadata({
    title: 'Contact us',
    description: 'Call or WhatsApp EdgeTechBD at +880 1329-661250, or visit us in Mirpur-2, Dhaka.',
    path: '/contact',
    locale: toLocale(lang),
  });
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
