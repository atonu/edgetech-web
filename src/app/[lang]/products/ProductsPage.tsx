'use client';
import { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from '@/i18n/navigation';
import { SlidersHorizontal, Grid3X3, LayoutList, ChevronDown, X, Search, ChevronLeft, ChevronRight } from 'lucide-react';
import ProductCard from '@/components/products/ProductCard';
import ProductCardSkeleton from '@/components/products/ProductCardSkeleton';
import { BrandDto, CategoryDto, PagedResult, ProductListDto, brandsApi, categoriesApi, productsApi } from '@/lib/api';
import { MAX_PRICE_FILTER, PRODUCTS_PAGE_SIZE, productQueryKey, productQueryParams, readProductFilters } from '@/lib/productQuery';
import { itemFromProduct, trackSearch, trackViewItemList } from '@/lib/gtm';
import styles from './products.module.css';

const sortOptions = [
  { value: 'newest', label: 'Newest First' },
  { value: 'price-asc', label: 'Price: Low to High' },
  { value: 'price-desc', label: 'Price: High to Low' },
  { value: 'name-asc', label: 'Name: A-Z' },
  { value: 'popular', label: 'Most Popular' },
];

interface Props {
  /** First result, loaded on the server. Null when the API could not be reached. */
  initial: { key: string; result: PagedResult<ProductListDto> } | null;
  initialCategories: CategoryDto[];
  initialBrands: BrandDto[];
}

export default function ProductsPage({ initial, initialCategories, initialBrands }: Props) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [products, setProducts] = useState<ProductListDto[]>(initial?.result.items ?? []);
  const [totalCount, setTotalCount] = useState(initial?.result.totalCount ?? 0);
  const [totalPages, setTotalPages] = useState(initial?.result.totalPages ?? 1);
  const [resolvedRequestKey, setResolvedRequestKey] = useState<string | null>(initial?.key ?? null);

  const [categoryOptions, setCategoryOptions] = useState<CategoryDto[]>(initialCategories);
  const [brandOptions, setBrandOptions] = useState<BrandDto[]>(initialBrands);

  // The address bar holds every filter except the price range.
  const filters = readProductFilters(key => searchParams.get(key), categoryOptions);
  const {
    category: selectedCategorySlug, subcategory: selectedSubcategorySlug, brand: selectedBrand,
    onSale, featured, sort: sortBy, page: currentPage, search: urlQ,
  } = filters;
  const selectedCategoryOption = categoryOptions.find(category => category.slug === selectedCategorySlug);
  const subcategoryOptions = selectedCategoryOption?.subCategories ?? [];

  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [showFilters, setShowFilters] = useState(false);

  const [search, setSearch] = useState(urlQ);
  const [priceRange, setPriceRange] = useState<[number, number]>([0, MAX_PRICE_FILTER]);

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

  const handleCategoryClick = (slug: string) => {
    const next = selectedCategorySlug === slug ? null : slug;
    updateUrlParams({ category: next, subcategory: null });
  };

  const handleSubcategoryClick = (slug: string) => {
    updateUrlParams({
      category: selectedCategorySlug,
      subcategory: selectedSubcategorySlug === slug ? null : slug,
    });
  };

  const handleBrandClick = (slug: string) => {
    const next = selectedBrand === slug ? null : slug;
    updateUrlParams({ brand: next });
  };

  const handleSortChange = (newSort: string) => {
    updateUrlParams({ sort: newSort === 'newest' ? null : newSort });
  };

  const handlePageChange = (newPage: number) => {
    updateUrlParams({ page: newPage > 1 ? newPage : null });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const clearFilters = () => {
    setSearch('');
    setPriceRange([0, MAX_PRICE_FILTER]);
    router.push('/products', { scroll: false });
  };

  const requestKey = productQueryKey(filters, priceRange);
  const loading = requestKey !== resolvedRequestKey;

  // Fetch products from the API whenever filters/page change
  useEffect(() => {
    let active = true;
    productsApi.getAll(productQueryParams(filters, priceRange)).then(res => {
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

  const activeFilterCount = [urlQ, selectedCategorySlug, selectedSubcategorySlug, selectedBrand, onSale, featured].filter(Boolean).length;

  const heading = [
    brandOptions.find(b => b.slug === selectedBrand)?.name,
    (subcategoryOptions.find(c => c.slug === selectedSubcategorySlug) ?? selectedCategoryOption)?.name,
  ].filter(Boolean).join(' ') || (onSale ? 'Products on Sale' : featured ? 'Featured Products' : 'Products');

  return (
    <div className={styles.productsPage}>
      <div className="container">
        {/* Page Header */}
        <div className={styles.pageHeader}>
          <div>
            <h1>{heading}</h1>
            <p className="text-muted">{loading ? 'Loading…' : `${totalCount} products found`}</p>
          </div>
          <div className={styles.headerControls}>
            <div className={styles.sortWrap}>
              <select value={sortBy} onChange={e => handleSortChange(e.target.value)} className={styles.sortSelect}>
                {sortOptions.map(o => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
              <ChevronDown size={14} className={styles.sortIcon} />
            </div>
            <div className={styles.viewToggle}>
              <button className={`${styles.viewBtn} ${viewMode === 'grid' ? styles.viewBtnActive : ''}`} onClick={() => setViewMode('grid')}>
                <Grid3X3 size={16} />
              </button>
              <button className={`${styles.viewBtn} ${viewMode === 'list' ? styles.viewBtnActive : ''}`} onClick={() => setViewMode('list')}>
                <LayoutList size={16} />
              </button>
            </div>
            <button className={`${styles.filterToggle} btn btn-ghost btn-sm`} onClick={() => setShowFilters(!showFilters)}>
              <SlidersHorizontal size={16} />
              Filters {activeFilterCount > 0 && <span className={styles.filterBadge}>{activeFilterCount}</span>}
            </button>
          </div>
        </div>

        {/* Mobile Search Bar (Outside filter panel, below controls row) */}
        <div className={styles.mobileSearchContainer}>
          <div className={styles.searchInput}>
            <Search size={16} />
            <input
              type="text"
              placeholder="Search products..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
            {search && <button onClick={() => setSearch('')}><X size={14} /></button>}
          </div>
        </div>

        <div className={styles.content}>
          {/* Sidebar Filters */}
          <aside className={`${styles.sidebar} ${showFilters ? styles.sidebarOpen : ''}`}>
            <div className={styles.filterCard}>
              <div className={styles.filterHeader}>
                <h4>Filters</h4>
                {activeFilterCount > 0 && (
                  <button className={styles.clearBtn} onClick={clearFilters}>Clear All</button>
                )}
              </div>

              {/* Search (Desktop only) */}
              <div className={`${styles.filterGroup} ${styles.desktopSearchGroup}`}>
                <label className={styles.filterLabel}>Search</label>
                <div className={styles.searchInput}>
                  <Search size={14} />
                  <input type="text" placeholder="Search products..." value={search} onChange={e => setSearch(e.target.value)} />
                  {search && <button onClick={() => setSearch('')}><X size={12} /></button>}
                </div>
              </div>

              {/* Categories */}
              <div className={styles.filterGroup}>
                <label className={styles.filterLabel}>Category</label>
                <div className={styles.filterOptions}>
                  {categoryOptions.map(cat => (
                    <button key={cat.slug ?? cat.name} className={`${styles.filterOption} ${selectedCategorySlug === cat.slug ? styles.filterOptionActive : ''}`}
                      onClick={() => handleCategoryClick(cat.slug ?? cat.name)}>
                      {cat.name}
                    </button>
                  ))}
                </div>
              </div>

              {subcategoryOptions.length > 0 && (
                <div className={styles.filterGroup}>
                  <label className={styles.filterLabel}>Subcategory</label>
                  <div className={styles.filterOptions}>
                    {subcategoryOptions.map(subcategory => (
                      <button
                        key={subcategory.slug ?? subcategory.name}
                        className={`${styles.filterOption} ${selectedSubcategorySlug === subcategory.slug ? styles.filterOptionActive : ''}`}
                        onClick={() => handleSubcategoryClick(subcategory.slug ?? subcategory.name)}
                      >
                        {subcategory.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Brands */}
              <div className={styles.filterGroup}>
                <label className={styles.filterLabel}>Brand</label>
                <div className={styles.filterOptions}>
                  {brandOptions.map(brand => (
                    <button key={brand.slug} className={`${styles.filterOption} ${selectedBrand === brand.slug ? styles.filterOptionActive : ''}`}
                      onClick={() => handleBrandClick(brand.slug)}>
                      {brand.name}
                    </button>
                  ))}
                </div>
              </div>

              {/* Price Range */}
              <div className={styles.filterGroup}>
                <label className={styles.filterLabel}>Price Range</label>
                <div className={styles.priceInputs}>
                  <input type="number" placeholder="Min" value={priceRange[0] || ''} className="input"
                    onChange={e => setPriceRange([Number(e.target.value) || 0, priceRange[1]])} />
                  <span>—</span>
                  <input type="number" placeholder="Max" value={priceRange[1] === MAX_PRICE_FILTER ? '' : priceRange[1]} className="input"
                    onChange={e => setPriceRange([priceRange[0], Number(e.target.value) || MAX_PRICE_FILTER])} />
                </div>
              </div>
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
                <h3>No products found</h3>
                <p className="text-muted">Try adjusting your filters or search term</p>
                <button className="btn btn-primary" onClick={clearFilters}>Clear Filters</button>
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
                      <ChevronLeft size={16} /> Prev
                    </button>
                    <span className={styles.pageIndicator}>Page {currentPage} of {totalPages}</span>
                    <button
                      className="btn btn-ghost btn-sm"
                      disabled={currentPage >= totalPages}
                      onClick={() => handlePageChange(currentPage + 1)}
                    >
                      Next <ChevronRight size={16} />
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
