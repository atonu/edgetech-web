import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import JsonLd from '@/components/JsonLd';
import type { PackageDto } from '@/lib/api';
import { breadcrumbJsonLd, packageJsonLd, pageMetadata, toLocale } from '@/lib/seo';
import { fetchApi } from '@/lib/server/fetchApi';
import PackageDetail from './PackageDetail';

type Props = { params: Promise<{ lang: string; id: string }> };

// Each package page is built on its first visit, then reused.
export const generateStaticParams = () => [];

const load = (id: string) => (/^[1-9]\d*$/.test(id) ? fetchApi<PackageDto>(`/packages/${id}`) : notFound());

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, id } = await params;
  const { data: pkg } = await load(id);
  if (!pkg) return { title: 'Package' };
  return pageMetadata({
    title: `${pkg.name} price in Bangladesh`,
    description: pkg.description || `${pkg.name} for ৳${pkg.packagePrice.toLocaleString('en-US')} from EdgeTechBD.`,
    path: `/packages/${pkg.id}`,
    locale: toLocale(lang),
    image: pkg.imageUrl,
  });
}

export default async function Page({ params }: Props) {
  const { id } = await params;
  const { data: pkg, missing } = await load(id);
  if (missing) notFound();
  return (
    <>
      {pkg && <JsonLd data={packageJsonLd(pkg)} />}
      {pkg && <JsonLd data={breadcrumbJsonLd([
        { name: 'Home', path: '/' }, { name: 'Packages', path: '/packages' }, { name: pkg.name, path: `/packages/${pkg.id}` },
      ])} />}
      <PackageDetail key={id} id={Number(id)} initial={pkg} />
    </>
  );
}
