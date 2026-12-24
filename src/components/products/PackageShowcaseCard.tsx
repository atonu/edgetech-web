'use client';
import Image from 'next/image';
import Link from '@/i18n/Link';
import { useRouter } from '@/i18n/navigation';
import { ShoppingCart, Zap, Package as PackageIcon } from 'lucide-react';
import toast from 'react-hot-toast';
import { PackageDto, packageCanOrder } from '@/lib/api';
import { getImageUrl } from '@/lib/imageUrl';
import { aggregatePackageItems } from '@/lib/packageItems';
import { useLocale, useT, useTr } from '@/i18n/LocaleProvider';
import { formatTaka } from '@/lib/money';
import { useCartStore } from '@/store/useCartStore';
import styles from './PackageShowcaseCard.module.css';
import cardStyles from './ProductCard.module.css';

interface Props { pkg: PackageDto; maxItems?: number; }

export default function PackageShowcaseCard({ pkg, maxItems = 3 }: Props) {
  const tr = useTr();
  const t = useT();
  const router = useRouter();
  const locale = useLocale();
  const { addPackage, orderPackage } = useCartStore();
  const canOrder = packageCanOrder(pkg);

  const savings = pkg.regularPrice - pkg.packagePrice;
  const savingsPct = pkg.regularPrice > 0 ? Math.round((savings / pkg.regularPrice) * 100) : 0;
  const uniqueItems = aggregatePackageItems(pkg.items);
  const shownItems = uniqueItems.slice(0, maxItems);
  const remaining = uniqueItems.length - shownItems.length;

  const handleAdd = () => {
    addPackage(pkg, 1);
    toast.success(tr('{name} added to cart', { name: pkg.name }));
  };

  const handleOrder = () => {
    orderPackage(pkg);
    router.push('/checkout');
  };

  return (
    <div className={styles.card}>
      <Link href={`/packages/${pkg.id}`} className={styles.imageWrap} aria-label={pkg.name}>
        {pkg.imageUrl ? (
          <Image src={getImageUrl(pkg.imageUrl)!} alt={pkg.name} fill sizes="(max-width: 640px) 100vw, 33vw" className={styles.image} />
        ) : (
          <div className={styles.imagePlaceholder}><PackageIcon size={48} /></div>
        )}
        <span className={styles.packageTag}><PackageIcon size={12} /> {tr('Package')}</span>
        {savings > 0 && <span className={styles.saveBadge}>{tr('Save {percent}%', { percent: savingsPct })}</span>}
      </Link>

      <div className={styles.body}>
        <Link href={`/packages/${pkg.id}`} className={styles.title}>{pkg.name}</Link>
        {pkg.description && <p className={styles.description}>{pkg.description}</p>}

        <div className={styles.items}>
          {shownItems.map(item => (
            <div key={`${pkg.id}-${item.productId}`} className={styles.item}>
              <div className={styles.itemImg}>
                {item.imageUrl ? (
                  <Image src={getImageUrl(item.imageUrl)!} alt="" fill sizes="34px" style={{ objectFit: 'cover' }} />
                ) : (
                  <Zap size={15} />
                )}
              </div>
              <span className={styles.itemName}>{item.productName}</span>
              {item.quantity > 1 && <span className={styles.itemQty}>×{item.quantity}</span>}
            </div>
          ))}
          {remaining > 0 && <span className={styles.moreItems}>{tr('+{count} more', { count: remaining })}</span>}
        </div>

        <div className={styles.priceRow}>
          <span className={styles.packagePrice}>{formatTaka(pkg.packagePrice, locale)}</span>
          {savings > 0 && <span className={styles.regularPrice}>{formatTaka(pkg.regularPrice, locale)}</span>}
        </div>

        <div className={styles.footer}>
          <Link href={`/packages/${pkg.id}`} className={styles.detailsLink}>
            {tr('View package details')}
          </Link>
          {/* Same buttons as the product card. */}
          <div className={styles.actions}>
            <button type="button" className={cardStyles.orderBtn} onClick={handleOrder} disabled={!canOrder}>
              {canOrder ? t.order : t.availability.OutOfStock}
            </button>
            {canOrder && (
              <button type="button" className={cardStyles.cartBtn} onClick={handleAdd} aria-label={`${t.addToCart}: ${pkg.name}`} title={t.addToCart}>
                <ShoppingCart size={26} aria-hidden />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
