import type { Metadata } from 'next';
import type { PackageDto } from '@/lib/api';
import { pageMetadata, toLocale } from '@/lib/seo';
import { fetchApi } from '@/lib/server/fetchApi';
import PackagesPage from './PackagesPage';

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  return pageMetadata({
    title: 'CCTV camera packages price in Bangladesh',
    description: 'Ready-made CCTV packages with cameras, recorder, power supply and cable at one price, with official warranty from EdgeTechBD.',
    path: '/packages',
    locale: toLocale(lang),
  });
}

export default async function Page() {
  const { data } = await fetchApi<PackageDto[]>('/packages');
  return <PackagesPage initial={data} />;
}
