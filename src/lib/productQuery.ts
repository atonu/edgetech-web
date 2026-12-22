import type { CategoryDto } from './api';

export const PRODUCTS_PAGE_SIZE = 15;
export const MAX_PRICE_FILTER = 100000;

export interface ProductFilters {
  search: string;
  category: string;
  subcategory: string;
  brand: string;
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
  const page = parseInt(get('page') || '1', 10);
  return {
    search: (get('q') || '').trim(),
    category: parent?.slug ?? category,
    subcategory: subcategory || (parent ? category : ''),
    brand: get('brand') || '',
    onSale: get('sale') === 'true',
    featured: get('featured') === 'true',
    sort: get('sort') || 'newest',
    page: isNaN(page) || page < 1 ? 1 : page,
  };
}

/** Query sent to GET /products. Undefined values are left out. */
export function productQueryParams(f: ProductFilters, price: [number, number] = [0, MAX_PRICE_FILTER]) {
  return {
    search: f.search || undefined,
    category: f.category || undefined,
    subcategory: f.subcategory || undefined,
    brand: f.brand || undefined,
    onSale: f.onSale || undefined,
    featured: f.featured || undefined,
    sort: f.sort,
    minPrice: price[0] || undefined,
    maxPrice: price[1] === MAX_PRICE_FILTER ? undefined : price[1],
    page: f.page,
    pageSize: PRODUCTS_PAGE_SIZE,
  };
}

export const productQueryKey = (f: ProductFilters, price: [number, number] = [0, MAX_PRICE_FILTER]) =>
  JSON.stringify(productQueryParams(f, price));
