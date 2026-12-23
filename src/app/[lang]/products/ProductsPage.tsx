'use client';
import { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from '@/i18n/navigation';
import { SlidersHorizontal, Grid3X3, LayoutList, ChevronDown, X, Search, ChevronLeft, ChevronRight } from 'lucide-react';
import ProductCard from '@/components/products/ProductCard';
import ProductCardSkeleton from '@/components/products/ProductCardSkeleton';
import ProductFilterFields, { type FilterChange } from '@/components/products/ProductFilterFields';
import Sheet from '@/components/ui/Sheet';
import { useTr } from '@/i18n/LocaleProvider';
import { BrandDto, CategoryDto, PagedResult, ProductFacetsDto, ProductListDto, brandsApi, categoriesApi, productsApi } from '@/lib/api';
import { PRODUCTS_PAGE_SIZE, facetParams, productQueryKey, productQueryParams, readProductFilters } from '@/lib/productQuery';
import { itemFromProduct, trackSearch, trackViewItemList } from '@/lib/gtm';
import styles from './products.module.css';

const sortOptions = [
  { value: 'newest', label: 'Newest First' },
  { value: 'price-asc', label: 'Price: Low to High' },
  { value: 'price-desc', label: 'Price: High to Low' },
  { value: 'name-asc', label: 'Name: A-Z' },
  { value: 'popular', label: 'Most Popular' },
];

const hasProducts = (category: CategoryDto) => (category.productCount ?? 1) > 0; // an older API sends no count: show it

interface Props {
  /** First result, loaded on the server. Null when the API could not be reached. */
  initial: { key: string; result: PagedResult<ProductListDto> } | null;
  initialCategories: CategoryDto[];
  initialBrands: BrandDto[];
  initialFacets: ProductFacetsDto | null;
}

export default function ProductsPage({ initial, initialCategories, initialBrands, initialFacets }: Props) {
  const tr = useTr();
  const router = useRouter();
  const searchParams = useSearchParams();

  const [products, setProducts] = useState<ProductListDto[]>(initial?.result.items ?? []);
  const [totalCount, setTotalCount] = useState(initial?.result.totalCount ?? 0);
  const [totalPages, setTotalPages] = useState(initial?.result.totalPages ?? 1);
  const [resolvedRequestKey, setResolvedRequestKey] = useState<string | null>(initial?.key ?? null);

  const [categoryOptions, setCategoryOptions] = useState<CategoryDto[]>(initialCategories);
  const [brandOptions, setBrandOptions] = useState<BrandDto[]>(initialBrands);

  const [facets, setFacets] = useState<ProductFacetsDto | null>(initialFacets);

  // The address bar holds every filter.
  const filters = readProductFilters(key => searchParams.get(key), categoryOptions);
  const {
    category: selectedCategorySlug, subcategory: selectedSubcategorySlug, brand: selectedBrand,
    minPrice, maxPrice, resolution, placement, onSale, featured, sort: sortBy, page: currentPage, search: urlQ,
  } = filters;
  const selectedCategoryOption = categoryOptions.find(category => category.slug === selectedCategorySlug);
  const subcategoryOptions = selectedCategoryOption?.subCategories ?? [];

  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [showFilters, setShowFilters] = useState(false);

  const [search, setSearch] = useState(urlQ);

  // Sync search input if URL changes externally
  useEffect(() => {
    setSearch(urlQ);
  }, [urlQ]);

  // Only needed when the server could not load the filter lists
  useEffect(() => {
    if (!initialCategories.length) categoriesApi.getAll().then(res => setCategoryOptions(res.data)).catch(() => {});
    if (!initialBrands.length) brandsApi.getAll().then(res => setBrandOptions(res.data)).catch(() => {});
  }, [initialCategories.length, initialBrands.length]);

  // Update URL search parameters helper
  const updateUrlParams = (updates: Record<string, string | number | null | undefined>) => {
    const params = new URLSearchParams(searchParams.toString());
    Object.entries(updates).forEach(([key, val]) => {
      if (val === null || val === undefined || val === '') {
        params.delete(key);
      } else {
        params.set(key, String(val));
      }
    });
    // Reset page to 1 unless page is specifically being updated
    if (!('page' in updates)) {
      params.delete('page');
    }
    const query = params.toString();
    router.push(query ? `/products?${query}` : '/products', { scroll: false });
  };

  // Debounce free-text search and update URL
  useEffect(() => {
    const timer = setTimeout(() => {
      const trimmed = search.trim();
      if (trimmed !== urlQ) {
        updateUrlParams({ q: trimmed || null });
      }
    }, 400);
    return () => clearTimeout(timer);
  }, [search]);

  // A new category starts without the camera filters, which may not exist there.
  const handleFilterChange = (change: FilterChange) =>
    updateUrlParams('category' in change ? { ...change, subcategory: null, resolution: null, placement: null } : change);

  const handleSortChange = (newSort: string) => {
    updateUrlParams({ sort: newSort === 'newest' ? null : newSort });
  };

  const handlePageChange = (newPage: number) => {
    updateUrlParams({ page: newPage > 1 ? newPage : null });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const clearFilters = () => {
    setSearch('');
    router.push('/products', { scroll: false });
  };

  const requestKey = productQueryKey(filters);
  const loading = requestKey !== resolvedRequestKey;

  // Fetch products from the API whenever filters/page change
  useEffect(() => {
    let active = true;
    productsApi.getAll(productQueryParams(filters)).then(res => {
      if (!active) return;
      setProducts(res.data.items);
      setTotalCount(res.data.totalCount);
      setTotalPages(res.data.totalPages);

      // List identity mirrors the URL, so GA4 shows which filter combination drove the views.
      const listId = ['products', onSale && 'sale', featured && 'featured', selectedCategorySlug, selectedSubcategorySlug, selectedBrand, urlQ && 'search']
        .filter(Boolean).join(':');
      trackViewItemList(
        listId,
        `Products${selectedCategorySlug ? ` · ${selectedCategorySlug}` : ''}${selectedSubcategorySlug ? ` · ${selectedSubcategorySlug}` : ''}${selectedBrand ? ` · ${selectedBrand}` : ''}`,
        res.data.items.map((p, i) => itemFromProduct(p, 1, (currentPage - 1) * PRODUCTS_PAGE_SIZE + i))
      );
      if (urlQ) trackSearch(urlQ, res.data.totalCount);
    }).catch(() => {
      if (!active || resolvedRequestKey === requestKey) return; // keep what is already on screen
      setProducts([]);
      setTotalCount(0);
      setTotalPages(1);
    }).finally(() => {
      if (active) setResolvedRequestKey(requestKey);
    });
    return () => { active = false; };
  }, [requestKey]);

  // Filter choices follow the category and the search words.
  const facetKey = JSON.stringify(facetParams(filters));
  useEffect(() => {
    let active = true;
    productsApi.getFacets(JSON.parse(facetKey)).then(res => { if (active) setFacets(res.data); }).catch(() => {});
    return () => { active = false; };
  }, [facetKey]);

  const activeFilterCount = [urlQ, selectedCategorySlug, selectedSubcategorySlug, selectedBrand, minPrice || maxPrice, resolution, placement, onSale, featured].filter(Boolean).length;

  const heading = [
    brandOptions.find(b => b.slug === selectedBrand)?.name,
    tr((subcategoryOptions.find(c => c.slug === selectedSubcategorySlug) ?? selectedCategoryOption)?.name ?? ''),
  ].filter(Boolean).join(' ') || tr(onSale ? 'Products on Sale' : featured ? 'Featured Products' : 'Products');

  const filterFields = (
    <ProductFilterFields
      filters={filters}
      categories={categoryOptions.filter(hasProducts)}
      brands={brandOptions}
      facets={facets}
      onChange={handleFilterChange}
    />
  );

  return (
    <div className={styles.productsPage}>
      <div className="container">
        {/* Page Header */}
        <div className={styles.pageHeader}>
          <div>
            <h1>{heading}</h1>
            <p className="text-muted">{loading ? tr('Loading…') : tr('{count} products found', { count: totalCount })}</p>
          </div>
          <div className={styles.headerControls}>
            <button type="button" className={styles.filterToggle} onClick={() => setShowFilters(true)}>
              <SlidersHorizontal size={16} aria-hidden /> {tr('Filters')}
              {activeFilterCount > 0 && <span className={styles.filterBadge}>{activeFilterCount}</span>}
            </button>
            <div className={styles.sortWrap}>
              <select aria-label={tr('Sort')} value={sortBy} onChange={e => handleSortChange(e.target.value)} className={styles.sortSelect}>
                {sortOptions.map(o => (
                  <option key={o.value} value={o.value}>{tr(o.label)}</option>
                ))}
              </select>
              <ChevronDown size={14} className={styles.sortIcon} />
            </div>
            <div className={styles.viewToggle}>
              <button className={`${styles.viewBtn} ${viewMode === 'grid' ? styles.viewBtnActive : ''}`} onClick={() => setViewMode('grid')} aria-label={tr('Grid view')}>
                <Grid3X3 size={16} />
              </button>
              <button className={`${styles.viewBtn} ${viewMode === 'list' ? styles.viewBtnActive : ''}`} onClick={() => setViewMode('list')} aria-label={tr('List view')}>
                <LayoutList size={16} />
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Search Bar (Outside filter panel, below controls row) */}
        <div className={styles.mobileSearchContainer}>
          <div className={styles.searchInput}>
            <Search size={16} />
            <input
              type="text"
              placeholder={tr('Search products...')} aria-label={tr('Search products...')}
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
            {search && <button type="button" onClick={() => setSearch('')} aria-label={tr('Clear search')}><X size={14} /></button>}
          </div>
        </div>

        {subcategoryOptions.some(hasProducts) && (
          <div className={styles.subcategories}>
            <button type="button" aria-pressed={!selectedSubcategorySlug} className={styles.filterOption} onClick={() => updateUrlParams({ subcategory: null })}>
              {tr('All')}
            </button>
            {subcategoryOptions.filter(hasProducts).map(subcategory => (
              <button
                type="button"
                key={subcategory.id}
                aria-pressed={selectedSubcategorySlug === subcategory.slug}
                className={styles.filterOption}
                // An old link can name only the subcategory, so the parent is written too.
                onClick={() => updateUrlParams({ category: selectedCategorySlug, subcategory: subcategory.slug })}
              >
                {tr(subcategory.name)}
              </button>
            ))}
          </div>
        )}

        <div className={styles.content}>
          {/* Computers: filters beside the products. Phones: the slide-up panel at the end. */}
          <aside className={styles.sidebar}>
            <div className={styles.filterCard}>
              <div className={styles.filterHeader}>
                <h4>{tr('Filters')}</h4>
                {activeFilterCount > 0 && <button type="button" className={styles.clearBtn} onClick={clearFilters}>{tr('Clear all')}</button>}
              </div>
              <div className={styles.filterGroup}>
                <span className={styles.filterLabel}>{tr('Search')}</span>
                <div className={styles.searchInput}>
                  <Search size={14} />
                  <input type="text" placeholder={tr('Search products...')} aria-label={tr('Search products...')} value={search} onChange={e => setSearch(e.target.value)} />
                  {search && <button type="button" onClick={() => setSearch('')} aria-label={tr('Clear search')}><X size={12} /></button>}
                </div>
              </div>
              {filterFields}
            </div>
          </aside>

          {/* Product Grid */}
          <div className={styles.productArea}>
            {loading ? (
              <div className={viewMode === 'grid' ? 'grid-5' : styles.listView}>
                {Array.from({ length: 15 }).map((_, i) => <ProductCardSkeleton key={`skeleton-${i}`} />)}
              </div>
            ) : products.length === 0 ? (
              <div className={styles.emptyState}>
                <Search size={48} />
                <h3>{tr('No products found')}</h3>
                <p className="text-muted">{tr('Try fewer filters or other search words')}</p>
                <button className="btn btn-primary" onClick={clearFilters}>{tr('Clear all')}</button>
              </div>
            ) : (
              <>
                <div className={viewMode === 'grid' ? 'grid-5' : styles.listView}>
                  {products.map((p, i) => (
                    <ProductCard key={p.id} product={p} index={i} />
                  ))}
                </div>

                {totalPages > 1 && (
                  <div className={styles.pagination}>
                    <button
                      className="btn btn-ghost btn-sm"
                      disabled={currentPage <= 1}
                      onClick={() => handlePageChange(currentPage - 1)}
                    >
                      <ChevronLeft size={16} /> {tr('Previous')}
                    </button>
                    <span className={styles.pageIndicator}>{tr('Page {page} of {total}', { page: currentPage, total: totalPages })}</span>
                    <button
                      className="btn btn-ghost btn-sm"
                      disabled={currentPage >= totalPages}
                      onClick={() => handlePageChange(currentPage + 1)}
                    >
                      {tr('Next')} <ChevronRight size={16} />
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {showFilters && (
        <Sheet
          title={tr('Filters')}
          onClose={() => setShowFilters(false)}
          footer={<>
            <button type="button" className="btn btn-ghost" onClick={clearFilters} disabled={activeFilterCount === 0}>{tr('Clear all')}</button>
            <button type="button" className={`btn btn-primary ${styles.showResults}`} onClick={() => setShowFilters(false)}>
              {loading ? tr('Loading…') : tr('Show {count} products', { count: totalCount })}
            </button>
          </>}
        >
          {filterFields}
        </Sheet>
      )}
    </div>
  );
}
