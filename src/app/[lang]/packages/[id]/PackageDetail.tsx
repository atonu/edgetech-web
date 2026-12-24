'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from '@/i18n/Link';
import { useRouter } from '@/i18n/navigation';
import { ArrowLeft, Check, ChevronRight, MessageCircle, Minus, Package as PackageIcon, Plus, ShoppingCart } from 'lucide-react';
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
// The order buttons and phone order bar are the product page's, so both pages look and work the same.
import buy from '../../products/[slug]/detail.module.css';

export default function PackageDetail({ id, initial }: { id: number; initial: PackageDto | null }) {
  const tr = useTr();
  const locale = useLocale();
  const [pkg, setPkg] = useState<PackageDto | null>(initial);
  const [loading, setLoading] = useState(!initial);
  const [quantity, setQuantity] = useState(1);
  const { addPackage, orderPackage } = useCartStore();
  const router = useRouter();
  const t = useT();
  const whatsAppUrl = useWhatsAppMessage(pkg && t.product.whatsAppText(pkg.name, formatTaka(pkg.packagePrice, locale), absoluteUrl(localizePath(`/packages/${pkg.id}`, locale))));

  useEffect(() => {
    // Refresh the server copy, so the price is current.
    packagesApi.get(id)
      .then(response => setPkg(response.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [id]);

  const addToCart = () => {
    if (!pkg) return;
    addPackage(pkg, quantity);
    toast.success(tr('{name} added to cart', { name: pkg.name }));
  };

  const orderNow = () => {
    if (!pkg) return;
    orderPackage(pkg, quantity);
    router.push('/checkout');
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
  const canOrder = packageCanOrder(pkg);

  return (
    <div className={`${styles.page} ${buy.hasBuyBar}`}>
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
            {/* On phones, ordering moves to the bar fixed at the bottom of the screen. */}
            <div className={buy.actions}>
              <div className={buy.quantityControl} role="group" aria-label={t.product.quantity}>
                <button type="button" onClick={() => setQuantity(q => Math.max(1, q - 1))} disabled={!canOrder} aria-label={t.product.less}><Minus size={16} /></button>
                <span aria-live="polite">{quantity}</span>
                <button type="button" onClick={() => setQuantity(q => q + 1)} disabled={!canOrder} aria-label={t.product.more}><Plus size={16} /></button>
              </div>
              <button type="button" className={buy.addToCartBtn} onClick={addToCart} disabled={!canOrder}>
                <ShoppingCart size={18} aria-hidden /> {t.addToCart}
              </button>
              <button type="button" className={`${buy.orderNowBtn} ${buy.desktopOnly}`} onClick={orderNow} disabled={!canOrder}>
                {canOrder ? t.order : t.availability.OutOfStock}
              </button>
              <a href={whatsAppUrl} target="_blank" rel="noopener noreferrer" className={`${buy.whatsAppLink} ${buy.desktopOnly}`}>
                <Image src="/wa.png" alt="" width={22} height={22} /> {t.product.askWhatsApp}
              </a>
            </div>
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

      {/* Phone only. data-buy-bar hides the site's bottom menu (globals.css). */}
      <div className={buy.buyBar} data-buy-bar>
        <a href={whatsAppUrl} target="_blank" rel="noopener noreferrer" className={buy.buyBarIcon}>
          <MessageCircle size={22} aria-hidden /><span>WhatsApp</span>
        </a>
        <button type="button" className={buy.buyBarIcon} onClick={addToCart} disabled={!canOrder} aria-label={t.addToCart}>
          <ShoppingCart size={22} aria-hidden />
          <span>{tr('Add')}</span>
        </button>
        <button type="button" className={buy.buyBarOrder} onClick={orderNow} disabled={!canOrder}>
          {canOrder ? t.order : t.availability.OutOfStock}
        </button>
      </div>
    </div>
  );
}
