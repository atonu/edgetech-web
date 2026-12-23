'use client';
import { useState, useMemo, useEffect } from 'react';
import { Package, ShoppingCart } from 'lucide-react';
import { useCartStore } from '@/store/useCartStore';
import { ProductListDto, packageBuilderApi } from '@/lib/api';
import { useLocale, useTr } from '@/i18n/LocaleProvider';
import { formatTaka } from '@/lib/money';
import { trackPackageBuild } from '@/lib/gtm';
import { Skeleton } from '@/components/ui/Skeleton';
import SolutionBuilder, { sections, buildProductsByBase } from '@/components/builder/SolutionBuilder';
import toast from 'react-hot-toast';
import styles from './builder.module.css';

export default function PackageBuilderPage() {
  const tr = useTr();
  const [selectedProducts, setSelectedProducts] = useState<Record<string, ProductListDto>>({});
  const [productsByBase, setProductsByBase] = useState<Record<string, ProductListDto[]>>({});
  const [loading, setLoading] = useState(true);
  const { addItem } = useCartStore();
  const locale = useLocale();

  useEffect(() => {
    packageBuilderApi.getSlots()
      .then(res => setProductsByBase(buildProductsByBase(res.data)))
      .catch(() => toast.error(tr('Failed to load products. Please refresh the page.')))
      .finally(() => setLoading(false));
  }, []);

  const totalPrice = useMemo(() => {
    return Object.values(selectedProducts).reduce((sum, p) => sum + (p.discountPrice ?? p.price), 0);
  }, [selectedProducts]);

  const filledSlots = Object.keys(selectedProducts).length;
  const selectedSectionCount = new Set(Object.keys(selectedProducts).map(slotKey => slotKey.split('_')[0])).size;
  const groupedSelectedProducts = useMemo(() => {
    const grouped = new Map<number, { product: ProductListDto; count: number; keys: string[] }>();

    Object.entries(selectedProducts).forEach(([slotKey, product]) => {
      const existing = grouped.get(product.id);
      if (existing) {
        existing.count += 1;
        existing.keys.push(slotKey);
        return;
      }

      grouped.set(product.id, { product, count: 1, keys: [slotKey] });
    });

    return Array.from(grouped.values());
  }, [selectedProducts]);

  const selectProduct = (slotKey: string, product: ProductListDto) => {
    setSelectedProducts(prev => ({ ...prev, [slotKey]: product }));
  };

  const addProduct = (sectionKey: string, product: ProductListDto) => {
    const slotKey = `${sectionKey}_${Math.random().toString(36).slice(2, 9)}`;
    setSelectedProducts(prev => ({ ...prev, [slotKey]: product }));
  };

  const clearSlot = (slotKey: string) => {
    setSelectedProducts(prev => {
      const next = { ...prev };
      delete next[slotKey];
      return next;
    });
  };

  const handleAddAllToCart = () => {
    Object.values(selectedProducts).forEach(p => addItem(p, 1, 'package_builder'));
    trackPackageBuild(filledSlots, totalPrice);
    toast.success(tr('{count} items added to cart', { count: filledSlots }));
  };

  return (
    <div className={styles.builderPage}>
      <div className="container">
        {/* Header */}
        <div className={styles.header}>
          <div>
            <h1><span className="gradient-text">{tr('Build Your Solution')}</span></h1>
            <p className="text-muted">{tr('Pick a product for each part of your setup.')}</p>
          </div>
        </div>

        {loading ? (
          <div className={styles.layout}>
            <div>
              <SolutionBuilder productsByBase={{}} loading selectedProducts={{}} onSelect={() => {}} onClear={() => {}} onAdd={() => {}} />
            </div>
            <div className={styles.sidebar}>
              <div className={styles.summaryCard}>
                <Skeleton width="60%" height="1.4rem" style={{ marginBottom: 16 }} />
                <Skeleton width="100%" height="2.2rem" style={{ marginBottom: 12 }} />
                <Skeleton width="100%" height="48px" radius="var(--radius-md)" />
              </div>
            </div>
          </div>
        ) : (
          <div className={styles.layout}>
            {/* Slot Grid grouped by Section (shared builder) */}
            <div>
              <SolutionBuilder
                productsByBase={productsByBase}
                loading={false}
                selectedProducts={selectedProducts}
                onSelect={selectProduct}
                onClear={clearSlot}
                onAdd={addProduct}
              />
            </div>

            {/* Summary Sidebar */}
            <div className={styles.sidebar}>
              <div className={styles.summaryCard}>
                <h3><Package size={18} /> {tr('Your setup')}</h3>
                <div className="divider" style={{ margin: '14px 0' }} />
                <div className={styles.summaryStats}>
                  <div className={styles.statItem}>
                    <span className={styles.statValue}>{filledSlots}</span>
                    <span className={styles.statLabel}>{tr('Products')}</span>
                  </div>
                  <div className={styles.statItem}>
                    <span className={styles.statValue}>{Math.max(sections.length - selectedSectionCount, 0)}</span>
                    <span className={styles.statLabel}>{tr('Parts left')}</span>
                  </div>
                </div>

                {groupedSelectedProducts.length > 0 && (
                  <div className={styles.selectedList}>
                    {groupedSelectedProducts.map(({ product, count, keys }) => {
                      const sectionKey = keys[0].split('_')[0];
                      const section = sections.find(s => s.key === sectionKey);
                      const label = section ? tr(section.label) : '';

                      return (
                        <div key={`${label}-${product.id}`} className={styles.selectedItem}>
                          <span className={styles.selectedItemSlot}>{label}</span>
                          <div className={styles.selectedItemDetails}>
                            <span className={styles.selectedItemName}>{product.name}</span>
                            <div className={styles.selectedItemMeta}>
                              <span className={styles.selectedItemCount}>× {count}</span>
                              <span className={styles.selectedItemPrice}>{formatTaka((product.discountPrice ?? product.price) * count, locale)}</span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="divider" style={{ margin: '14px 0' }} />
                <div className={styles.totalRow}>
                  <span>{tr('Total')}</span>
                  <span className={styles.totalPrice}>{formatTaka(totalPrice, locale)}</span>
                </div>

                <div className={styles.sidebarActions}>
                  <button className="btn btn-primary btn-lg w-full" style={{ justifyContent: 'center' }}
                    disabled={filledSlots === 0} onClick={handleAddAllToCart}>
                    <ShoppingCart size={18} /> {tr('Add all to cart')}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
