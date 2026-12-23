import type { Metadata } from 'next';
import JsonLd from '@/components/JsonLd';
import type { BrandDto, CategoryDto, PagedResult, ProductFacetsDto, ProductListDto } from '@/lib/api';
import { facetParams, productQueryKey, productQueryParams, readProductFilters } from '@/lib/productQuery';
import { breadcrumbJsonLd, pageMetadata, toLocale } from '@/lib/seo';
import { fetchApi } from '@/lib/server/fetchApi';
import ProductsPage from './ProductsPage';

type Props = {
  params: Promise<{ lang: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

async function load(searchParams: Props['searchParams']) {
  const query = await searchParams;
  const [categories, brands] = await Promise.all([
    fetchApi<CategoryDto[]>('/categories'),
    fetchApi<BrandDto[]>('/brands'),
  ]);
  const filters = readProductFilters(key => [query[key]].flat()[0], categories.data ?? []);
  const parent = categories.data?.find(c => c.slug === filters.category);
  const category = parent?.subCategories?.find(c => c.slug === filters.subcategory) ?? parent;
  const brand = brands.data?.find(b => b.slug === filters.brand);
  return { filters, category, brand, categories: categories.data, brands: brands.data };
}

/** The address Google should index for this view: one per category, brand, sale list and results page. */
function canonicalPath({ filters, category, brand }: Awaited<ReturnType<typeof load>>) {
  const params = new URLSearchParams();
  if (category?.slug) params.set('category', category.slug);
  if (brand) params.set('brand', brand.slug);
  if (filters.onSale) params.set('sale', 'true');
  if (filters.featured) params.set('featured', 'true');
  if (filters.page > 1) params.set('page', String(filters.page));
  const query = params.toString();
  return query ? `/products?${query}` : '/products';
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { lang } = await params;
  const view = await load(searchParams);
  const { filters, category, brand } = view;
  const subject = [brand?.name, category?.name].filter(Boolean).join(' ');
  const name = subject || (filters.onSale ? 'Products on sale' : filters.featured ? 'Featured products' : 'CCTV, networking and IT products');
  return pageMetadata({
    title: `${name} price in Bangladesh${filters.page > 1 ? ` - page ${filters.page}` : ''}`,
    description: category?.description
      || `Compare prices for ${subject || 'CCTV cameras, recorders, networking and IT products'} in Bangladesh. Official warranty and 0% EMI up to 36 months at EdgeTechBD.`,
    path: canonicalPath(view),
    locale: toLocale(lang),
    noindex: !!filters.search,
  });
}

function toQuery(params: Record<string, string | number | boolean | undefined>) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined) query.set(key, String(value));
  }
  return query;
}

export default async function Page({ searchParams }: Props) {
  const view = await load(searchParams);
  const { filters, category } = view;
  const [products, facets] = await Promise.all([
    fetchApi<PagedResult<ProductListDto>>(`/products?${toQuery(productQueryParams(filters))}`),
    fetchApi<ProductFacetsDto>(`/products/facets?${toQuery(facetParams(filters))}`),
  ]);
  return (
    <>
      {category?.slug && (
        <JsonLd data={breadcrumbJsonLd([
          { name: 'Home', path: '/' },
          { name: 'Products', path: '/products' },
          { name: category.name, path: `/products?category=${encodeURIComponent(category.slug)}` },
        ])} />
      )}
      <ProductsPage
        initial={products.data && { key: productQueryKey(filters), result: products.data }}
        initialCategories={view.categories ?? []}
        initialBrands={view.brands ?? []}
        initialFacets={facets.data}
      />
    </>
  );
}
