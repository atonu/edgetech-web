import type { CategoryDto } from './api';

export const PRODUCTS_PAGE_SIZE = 15;

/** Quick price choices. No max means "and up". */
export const PRICE_RANGES: { min: number; max?: number }[] = [
  { min: 0, max: 2000 },
  { min: 2000, max: 5000 },
  { min: 5000, max: 10000 },
  { min: 10000, max: 20000 },
  { min: 20000 },
];

export interface ProductFilters {
  search: string;
  category: string;
  subcategory: string;
  brand: string;
  minPrice?: number;
  maxPrice?: number;
  resolution: string;
  placement: string;
  onSale: boolean;
  featured: boolean;
  sort: string;
  page: number;
}

/** Filters from the address bar. An old link that names a subcategory as the category is mapped to its parent. */
export function readProductFilters(get: (key: string) => string | null | undefined, categories: CategoryDto[]): ProductFilters {
  const category = get('category') || '';
  const subcategory = get('subcategory') || '';
  const parent = categories.find(c => c.subCategories?.some(sub => sub.slug === category));
  const price = (key: string) => {
    const value = Number(get(key));
    return value > 0 ? value : undefined;
  };
  const page = parseInt(get('page') || '1', 10);
  return {
    search: (get('q') || '').trim(),
    category: parent?.slug ?? category,
    subcategory: subcategory || (parent ? category : ''),
    brand: get('brand') || '',
    minPrice: price('minPrice'),
    maxPrice: price('maxPrice'),
    resolution: get('resolution') || '',
    placement: get('placement') || '',
    onSale: get('sale') === 'true',
    featured: get('featured') === 'true',
    sort: get('sort') || 'newest',
    page: isNaN(page) || page < 1 ? 1 : page,
  };
}

/** Query sent to GET /products. Undefined values are left out. */
export function productQueryParams(f: ProductFilters) {
  return {
    search: f.search || undefined,
    category: f.category || undefined,
    subcategory: f.subcategory || undefined,
    brand: f.brand || undefined,
    onSale: f.onSale || undefined,
    featured: f.featured || undefined,
    sort: f.sort,
    minPrice: f.minPrice,
    maxPrice: f.maxPrice,
    resolution: f.resolution || undefined,
    placement: f.placement || undefined,
    page: f.page,
    pageSize: PRODUCTS_PAGE_SIZE,
  };
}

export const productQueryKey = (f: ProductFilters) => JSON.stringify(productQueryParams(f));

/** Query sent to GET /products/facets: the list before brand, price and camera filters. */
export const facetParams = (f: ProductFilters) => ({
  search: f.search || undefined,
  category: f.category || undefined,
  subcategory: f.subcategory || undefined,
});
