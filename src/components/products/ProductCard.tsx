'use client';
import Image from 'next/image';
import Link from '@/i18n/Link';
import { useRouter } from '@/i18n/navigation';
import { useLocale, useT } from '@/i18n/LocaleProvider';
import { Check, Phone, ShoppingCart, Star, Zap } from 'lucide-react';
import { useCartStore } from '@/store/useCartStore';
import { ProductListDto, productAvailability } from '@/lib/api';
import toast from 'react-hot-toast';
import { getImageUrl } from '@/lib/imageUrl';
import { formatTaka } from '@/lib/money';
import { trackSelectItem } from '@/lib/gtm';
import styles from './ProductCard.module.css';

interface Props { product: ProductListDto; index?: number; }

export default function ProductCard({ product, index = 0 }: Props) {
  const router = useRouter();
  const locale = useLocale();
  const t = useT();
  const { addItem, orderItem } = useCartStore();

  const availability = productAvailability(product);
  // Only In Stock can be ordered online; the stock count never blocks ordering.
  const canOrder = availability === 'InStock';
  const price = product.discountPrice ?? product.price;
  const discount = product.discountPrice && product.discountPrice < product.price
    ? Math.round((1 - product.discountPrice / product.price) * 100)
    : 0;
  const reviewCount = product.reviewCount ?? 0;

  const handleAddToCart = () => {
    addItem(product, 1, 'product_card');
    toast.success(t.addedToCart(product.name));
  };

  const handleOrder = () => {
    orderItem(product, 1, 'product_card_order_now');
    router.push('/checkout');
  };

  return (
    <article className={styles.card}>
      <Link href={`/products/${product.slug}`} className={styles.link} onClick={() => trackSelectItem(product, index)}>
        <div className={styles.imageWrap}>
          {product.primaryImageUrl ? (
            <Image
              src={getImageUrl(product.primaryImageUrl)!}
              alt={product.name}
              fill
              sizes="(max-width: 768px) 50vw, (max-width: 1200px) 33vw, 20vw"
              className={styles.image}
            />
          ) : (
            <div className={styles.imagePlaceholder}><Zap size={40} /></div>
          )}
          {discount > 0 && <span className={`badge badge-success ${styles.badge}`}>-{discount}%</span>}
        </div>

        <div className={styles.info}>
          <div className={styles.pricing}>
            <span className={styles.price}>{price > 0 ? formatTaka(price, locale) : t.callForPrice}</span>
            {discount > 0 && <span className={styles.original}>{formatTaka(product.price, locale)}</span>}
          </div>
          <h3 className={styles.name}>{product.name}</h3>
          <div className={styles.details}>
            <span className={canOrder ? styles.inStock : availability === 'OutOfStock' ? styles.outOfStock : styles.notOrderable}>
              {canOrder && <Check size={12} aria-hidden />} {t.availability[availability]}
            </span>
            {reviewCount > 0 && (
              <span className={styles.rating}>
                <Star size={12} fill="currentColor" aria-hidden /> {(product.averageRating ?? 0).toFixed(1)} ({reviewCount})
              </span>
            )}
          </div>
        </div>
      </Link>

      <div className={styles.actions}>
        {availability === 'CallForPrice' ? (
          <a href="tel:+8801329661250" className={styles.orderBtn}><Phone size={15} aria-hidden /> {t.nav.call}</a>
        ) : (
          <button type="button" className={styles.orderBtn} onClick={handleOrder} disabled={!canOrder}>
            {canOrder ? t.order : t.availability[availability]}
          </button>
        )}
        {canOrder && (
          <button type="button" className={styles.cartBtn} onClick={handleAddToCart} aria-label={`${t.addToCart}: ${product.name}`} title={t.addToCart}>
            <ShoppingCart size={17} aria-hidden />
          </button>
        )}
      </div>
    </article>
  );
}
