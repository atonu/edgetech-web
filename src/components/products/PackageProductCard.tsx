'use client';
import Image from 'next/image';
import Link from '@/i18n/Link';
import { useRouter } from '@/i18n/navigation';
import { useLocale, useT } from '@/i18n/LocaleProvider';
import { Package as PackageIcon, ShoppingCart } from 'lucide-react';
import { useCartStore } from '@/store/useCartStore';
import { PackageDto, packageCanOrder } from '@/lib/api';
import toast from 'react-hot-toast';
import { getImageUrl } from '@/lib/imageUrl';
import { formatTaka } from '@/lib/money';
import { aggregatePackageItems } from '@/lib/packageItems';
import styles from './ProductCard.module.css';

interface Props { pkg: PackageDto; }

/** A package shown with the product card's look, for rows that mix both. */
export default function PackageProductCard({ pkg }: Props) {
  const router = useRouter();
  const locale = useLocale();
  const t = useT();
  const { addPackage, orderPackage } = useCartStore();

  const discount = pkg.regularPrice > pkg.packagePrice
    ? Math.round((1 - pkg.packagePrice / pkg.regularPrice) * 100)
    : 0;
  const canOrder = packageCanOrder(pkg);
  const productCount = aggregatePackageItems(pkg.items).length;
  const unitCount = pkg.items.reduce((total, item) => total + item.quantity, 0);

  const handleAddToCart = () => {
    addPackage(pkg, 1);
    toast.success(t.addedToCart(pkg.name));
  };

  const handleOrder = () => {
    orderPackage(pkg);
    router.push('/checkout');
  };

  return (
    <article className={styles.card}>
      <Link href={`/packages/${pkg.id}`} className={styles.link}>
        <div className={styles.imageWrap}>
          {pkg.imageUrl ? (
            <Image
              src={getImageUrl(pkg.imageUrl)!}
              alt={pkg.name}
              fill
              sizes="(max-width: 768px) 50vw, (max-width: 1200px) 33vw, 20vw"
              className={styles.image}
            />
          ) : (
            <div className={styles.imagePlaceholder}><PackageIcon size={40} /></div>
          )}
          <span className={`badge badge-primary ${styles.badge}`}>{t.package}{discount > 0 && ` -${discount}%`}</span>
        </div>

        <div className={styles.info}>
          <div className={styles.pricing}>
            <span className={styles.price}>{formatTaka(pkg.packagePrice, locale)}</span>
            {discount > 0 && <span className={styles.original}>{formatTaka(pkg.regularPrice, locale)}</span>}
          </div>
          <h3 className={styles.name}>{pkg.name}</h3>
          <div className={styles.details}>
            <span>{t.packageContents(productCount, unitCount)}</span>
            {!canOrder && <span className={styles.outOfStock}>{t.availability.OutOfStock}</span>}
          </div>
        </div>
      </Link>

      <div className={styles.actions}>
        <button type="button" className={styles.orderBtn} onClick={handleOrder} disabled={!canOrder}>{canOrder ? t.order : t.availability.OutOfStock}</button>
        {canOrder && <button type="button" className={styles.cartBtn} onClick={handleAddToCart} aria-label={`${t.addToCart}: ${pkg.name}`} title={t.addToCart}>
          <ShoppingCart size={26} aria-hidden />
        </button>}
      </div>
    </article>
  );
}
