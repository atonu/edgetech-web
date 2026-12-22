import { permanentRedirect } from 'next/navigation';
import { localizePath } from '@/i18n/config';
import { toLocale } from '@/lib/seo';

interface Props {
  params: Promise<{ lang: string; slug: string }>;
}

export default async function CategoryRedirectPage({ params }: Props) {
  const { lang, slug } = await params;
  permanentRedirect(localizePath(`/products?category=${encodeURIComponent(decodeURIComponent(slug))}`, toLocale(lang)));
}
