import type { Metadata } from 'next';
import JsonLd from '@/components/JsonLd';
import type { BrandDto, CategoryDto, HappyCustomerDto, HeroCarouselDto, HomeGroupsResponse, PackageDto, PagedResult, ProductListDto } from '@/lib/api';
import { pageMetadata, storeJsonLd, toLocale } from '@/lib/seo';
import { fetchApi } from '@/lib/server/fetchApi';
import HomePage, { type HomeData } from './HomePage';

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  const title = 'CCTV cameras, security and IT products in Bangladesh | EdgeTechBD';
  return {
    ...pageMetadata({
      title,
      description: 'Buy CCTV cameras, DVR and NVR, networking and IT products in Bangladesh with official warranty, 0% EMI up to 36 months and engineer support from EdgeTechBD.',
      path: '/',
      locale: toLocale(lang),
    }),
    title: { absolute: title },
  };
}

export default async function Page() {
  const [carousel, products, groups, packages, customers, categories, brands] = await Promise.all([
    fetchApi<HeroCarouselDto>('/hero-carousel'),
    fetchApi<PagedResult<ProductListDto>>('/products?sort=newest&page=1&pageSize=100'),
    fetchApi<HomeGroupsResponse>('/product-groups/home'),
    fetchApi<PackageDto[]>('/packages'),
    fetchApi<HappyCustomerDto[]>('/happy-customers'),
    fetchApi<CategoryDto[]>('/categories'),
    fetchApi<BrandDto[]>('/brands'),
  ]);
  const data: HomeData = {
    carousel: carousel.data,
    products: products.data?.items ?? null,
    groups: groups.data,
    packages: packages.data,
    customers: customers.data,
    categories: categories.data,
    brands: brands.data,
  };
  return (
    <>
      <JsonLd data={storeJsonLd} />
      <HomePage initial={data} />
    </>
  );
}
