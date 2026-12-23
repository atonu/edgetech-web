'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from '@/i18n/Link';
import { ArrowLeft, Check, ChevronRight, Package as PackageIcon, ShoppingCart } from 'lucide-react';
import toast from 'react-hot-toast';
import { PackageDto, packageCanOrder, packagesApi } from '@/lib/api';
import { aggregatePackageItems } from '@/lib/packageItems';
import { getImageUrl } from '@/lib/imageUrl';
import { useCartStore } from '@/store/useCartStore';
import { useLocale, useT, useTr } from '@/i18n/LocaleProvider';
import { localizePath } from '@/i18n/config';
import { absoluteUrl } from '@/lib/seo';
import { useWhatsAppMessage } from '@/store/useWhatsAppStore';
import { formatTaka } from '@/lib/money';
import { Skeleton } from '@/components/ui/Skeleton';
import styles from './package-detail.module.css';

export default function PackageDetail({ id, initial }: { id: number; initial: PackageDto | null }) {
  const tr = useTr();
  const locale = useLocale();
  const [pkg, setPkg] = useState<PackageDto | null>(initial);
  const [loading, setLoading] = useState(!initial);
  const { addPackage } = useCartStore();
  const t = useT();
  useWhatsAppMessage(pkg && t.product.whatsAppText(pkg.name, formatTaka(pkg.packagePrice, locale), absoluteUrl(localizePath(`/packages/${pkg.id}`, locale))));

  useEffect(() => {
    // Refresh the server copy, so the price is current.
    packagesApi.get(id)
      .then(response => setPkg(response.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [id]);

  const addToCart = () => {
    if (!pkg) return;
    addPackage(pkg, 1);
    toast.success(tr('{name} added to cart', { name: pkg.name }));
  };

  if (loading) {
    return (
      <div className={styles.page}>
        <div className="container">
          <Skeleton width="35%" height="1rem" style={{ marginBottom: 24 }} />
          <div className={styles.summary}>
            <Skeleton height="360px" radius="var(--radius-xl)" />
            <div><Skeleton width="70%" height="2rem" /><Skeleton width="90%" height="1rem" style={{ marginTop: 18 }} /><Skeleton width="45%" height="2rem" style={{ marginTop: 28 }} /></div>
          </div>
        </div>
      </div>
    );
  }

  if (!pkg) {
    return (
      <div className={styles.page}>
        <div className="container">
          <div className={styles.empty}>
            <PackageIcon size={48} />
            <h1>{tr('Package not found')}</h1>
            <p>{tr('This package may have been removed or is no longer available.')}</p>
            <Link href="/packages" className="btn btn-primary">{tr('Browse packages')}</Link>
          </div>
        </div>
      </div>
    );
  }

  const items = aggregatePackageItems(pkg.items);
  const savings = pkg.regularPrice - pkg.packagePrice;
  const savingsPercent = pkg.regularPrice > 0 ? Math.round((savings / pkg.regularPrice) * 100) : 0;

  return (
    <div className={styles.page}>
      <div className="container">
        <nav className={styles.breadcrumb} aria-label="Breadcrumb">
          <Link href="/">{tr('Home')}</Link><ChevronRight size={14} />
          <Link href="/packages">{tr('Packages')}</Link><ChevronRight size={14} />
          <span>{pkg.name}</span>
        </nav>

        <section className={styles.summary}>
          <div className={styles.imageWrap}>
            {pkg.imageUrl ? (
              <Image src={getImageUrl(pkg.imageUrl)!} alt={pkg.name} fill priority sizes="(max-width: 768px) 100vw, 50vw" className={styles.image} />
            ) : (
              <div className={styles.imagePlaceholder}><PackageIcon size={64} /></div>
            )}
            {savings > 0 && <span className={styles.savingsBadge}>{tr('Save {percent}%', { percent: savingsPercent })}</span>}
          </div>

          <div className={styles.info}>
            <span className="section-label"><PackageIcon size={14} /> {tr('Ready-made package')}</span>
            <h1>{pkg.name}</h1>
            {pkg.description && <p className={styles.description}>{pkg.description}</p>}
            <div className={styles.pricing}>
              <strong>{formatTaka(pkg.packagePrice, locale)}</strong>
              {pkg.regularPrice > pkg.packagePrice && <del>{formatTaka(pkg.regularPrice, locale)}</del>}
            </div>
            <p className={styles.includedSummary}><Check size={16} /> {t.packageContents(items.length, items.reduce((sum, item) => sum + item.quantity, 0))}</p>
            <button type="button" className="btn btn-primary btn-lg" onClick={addToCart} disabled={!packageCanOrder(pkg)}>
              {packageCanOrder(pkg) ? <><ShoppingCart size={18} /> {tr('Add package to cart')}</> : tr('Out of stock')}
            </button>
            <Link href="/packages" className={styles.backLink}><ArrowLeft size={15} /> {tr('Back to packages')}</Link>
          </div>
        </section>

        <section className={styles.contents}>
          <div className={styles.sectionHeading}>
            <h2>{tr('What is in the package')}</h2>
          </div>
          {items.length === 0 ? (
            <p className={styles.noItems}>{tr('This package has no listed products.')}</p>
          ) : (
            <div className={styles.itemsGrid}>
              {items.map(item => (
                <article className={styles.itemCard} key={`${pkg.id}-${item.productId}`}>
                  <div className={styles.itemImageWrap}>
                    {item.imageUrl ? (
                      <Image src={getImageUrl(item.imageUrl)!} alt={item.productName} fill sizes="(max-width: 640px) 45vw, 220px" className={styles.itemImage} />
                    ) : (
                      <div className={styles.itemImagePlaceholder}><PackageIcon size={36} /></div>
                    )}
                    <span className={styles.quantityBadge}>×{item.quantity}</span>
                  </div>
                  <div className={styles.itemInfo}>
                    <h3>{item.productName}</h3>
                    {(item.availability ?? 'InStock') !== 'InStock' && <p style={{ color: 'var(--color-error)' }}>{tr('Out of stock')}</p>}
                    <p>{tr('{price} each', { price: formatTaka(item.unitPrice, locale) })}</p>
                    <strong>{tr('Total: {price}', { price: formatTaka(item.unitPrice * item.quantity, locale) })}</strong>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
