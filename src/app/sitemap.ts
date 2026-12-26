import type { MetadataRoute } from 'next';
import { BANGLA_PUBLIC, localizePath } from '@/i18n/config';
import type { CategoryDto, PackageDto, PagedResult, ProductListDto } from '@/lib/api';
import { absoluteUrl, productPath } from '@/lib/seo';
import { fetchApi } from '@/lib/server/fetchApi';

// Built on request: the API cannot be reached while the Docker image is being built.
export const dynamic = 'force-dynamic';

const STATIC_PATHS = ['/', '/products', '/packages', '/services', '/package-builder', '/about', '/contact', '/terms', '/privacy', '/refund-policy', '/track-order'];

async function allProducts(): Promise<ProductListDto[]> {
  const items: ProductListDto[] = [];
  for (let page = 1; ; page++) {
    const { data } = await fetchApi<PagedResult<ProductListDto>>(`/products?page=${page}&pageSize=100`);
    if (!data) return items;
    items.push(...data.items);
    if (page >= data.totalPages) return items;
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [products, categories, packages] = await Promise.all([
    allProducts(),
    fetchApi<CategoryDto[]>('/categories'),
    fetchApi<PackageDto[]>('/packages'),
  ]);

  const paths = [
    ...STATIC_PATHS,
    ...(categories.data ?? []).flatMap(category => [category, ...(category.subCategories ?? [])])
      .filter(category => category.slug && (category.productCount ?? 1) > 0)
      .map(category => `/products?category=${encodeURIComponent(category.slug!)}`),
    ...products.map(product => productPath(product.slug)),
    ...(packages.data ?? []).filter(pkg => pkg.isActive).map(pkg => `/packages/${pkg.id}`),
  ];

  // Next.js writes these addresses into XML as they are, so "&" has to be escaped here.
  const xml = (path: string) => absoluteUrl(path).replace(/&/g, '&amp;');
  return paths.map(path => ({
    url: xml(path),
    ...(BANGLA_PUBLIC && { alternates: { languages: { en: xml(path), bn: xml(localizePath(path, 'bn')) } } }),
  }));
}
