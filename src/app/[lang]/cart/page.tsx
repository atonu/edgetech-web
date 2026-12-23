'use client';
import { useEffect, useRef } from 'react';
import Image from 'next/image';
import Link from '@/i18n/Link';
import { Trash2, ShoppingBag, ArrowLeft, Zap, ShieldCheck, Truck, Package } from 'lucide-react';
import { motion } from 'framer-motion';
import { useCartStore } from '@/store/useCartStore';
import { useLocale, useTr } from '@/i18n/LocaleProvider';
import { formatTaka } from '@/lib/money';
import { useDeliveryRates } from '@/hooks/useDeliveryRates';
import { getImageUrl } from '@/lib/imageUrl';
import { itemFromCartItem, trackViewCart } from '@/lib/gtm';
import { aggregatePackageItems } from '@/lib/packageItems';
import QuantityStepper from '@/components/ui/QuantityStepper';
import styles from './cart.module.css';

export default function CartPage() {
  const tr = useTr();
  const { items, packages, updateQuantity, removeItem, removePackage, updatePackageQuantity, clearCart, total, count } = useCartStore();
  const rates = useDeliveryRates();
  const locale = useLocale();
  const money = (amount: number) => formatTaka(amount, locale);

  // Once per visit — not on every quantity tweak.
  const viewed = useRef(false);
  useEffect(() => {
    if (viewed.current || items.length === 0) return;
    viewed.current = true;
    trackViewCart(items.map(i => itemFromCartItem(i)));
  }, [items]);

  if (items.length === 0 && packages.length === 0) {
    return (
      <div className={styles.cartPage}>
        <div className="container">
          <div className={styles.emptyCart}>
            <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
              <ShoppingBag size={64} className={styles.emptyIcon} />
            </motion.div>
            <h2>{tr('Your cart is empty')}</h2>
            <p className="text-muted">{tr('Looks like you haven\'t added any products yet.')}</p>
            <Link href="/products" className="btn btn-primary btn-lg">
              <ArrowLeft size={18} /> {tr('Continue shopping')}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const totalAmount = total();

  return (
    <div className={styles.cartPage}>
      <div className="container">
        <div className={styles.header}>
          <h1>{tr('Shopping cart')}</h1>
          <span className="text-muted">{tr('{count} items', { count: count() })}</span>
        </div>

        <div className={styles.layout}>
          {/* Cart Items */}
          <div className={styles.itemsSection}>
            {/* Package (bundle) lines */}
            {packages.map((pkg, idx) => (
              <motion.div key={`pkg-${pkg.packageId}`} className={styles.packageItem}
                initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }}
                transition={{ delay: idx * 0.05 }}>
                <div className={styles.packageHeader}>
                  <div className={styles.packageThumb}>
                    {pkg.imageUrl ? (
                      <Image src={getImageUrl(pkg.imageUrl)!} alt={pkg.name} fill sizes="72px" style={{ objectFit: 'cover' }} />
                    ) : (
                      <Package size={24} />
                    )}
                  </div>
                  <div className={styles.packageTitleBlock}>
                    <span className={styles.packageBadge}><Package size={12} /> {tr('Package')}</span>
                    <div className={styles.packageName} title={pkg.name}>{pkg.name}</div>
                    <div className={styles.packagePricing}>
                      <span className={styles.packagePrice}>{money(pkg.packagePrice)}</span>
                      {pkg.regularPrice > pkg.packagePrice && (
                        <span className={styles.packageRegular}>{money(pkg.regularPrice)}</span>
                      )}
                    </div>
                  </div>
                  <QuantityStepper value={pkg.quantity} onChange={value => updatePackageQuantity(pkg.packageId, value)} label={tr('{name}: quantity', { name: pkg.name })} />
                  <button className={styles.removeBtn} aria-label={tr('Remove')} onClick={() => removePackage(pkg.packageId)}>
                    <Trash2 size={16} />
                  </button>
                </div>

                <div className={styles.packageItemsList}>
                  {aggregatePackageItems(pkg.items).map((item, i) => (
                    <div key={`pkg-${pkg.packageId}-item-${i}`} className={styles.packageComponent}>
                      <div className={styles.packageComponentImg}>
                        {item.imageUrl ? (
                          <Image src={getImageUrl(item.imageUrl)!} alt="" fill sizes="30px" style={{ objectFit: 'cover' }} />
                        ) : (
                          <Zap size={14} />
                        )}
                      </div>
                      <span className={styles.packageComponentName}>{item.productName}</span>
                      {item.quantity > 1 && <span className="text-muted">×{item.quantity}</span>}
                    </div>
                  ))}
                </div>

                <div className={styles.packageFooter}>
                  <span className="text-muted" style={{ fontSize: '0.8rem' }}>{tr('Bundle price applied at checkout')}</span>
                  <span className={styles.packageLineTotal}>{money(pkg.packagePrice * pkg.quantity)}</span>
                </div>
              </motion.div>
            ))}

            {/* Standalone product lines */}
            {items.map((item, idx) => {
              const effectivePrice = item.discountPrice ?? item.price;
              return (
                <motion.div key={item.productId} className={styles.cartItem}
                  initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: (packages.length + idx) * 0.05 }}>
                  <div className={styles.itemImage}>
                    {item.imageUrl ? (
                      <Image src={getImageUrl(item.imageUrl)!} alt={item.productName} fill sizes="80px" style={{ objectFit: 'cover' }} />
                    ) : (
                      <div className={styles.imagePlaceholder}><Zap size={24} /></div>
                    )}
                  </div>
                  <div className={styles.itemInfo}>
                    <Link href={item.slug ? `/products/${item.slug}` : `/products?q=${encodeURIComponent(item.productName)}`} className={styles.itemName} title={item.productName}>{item.productName}</Link>
                    <div className={styles.itemPricing}>
                      <span className={styles.itemPrice}>{money(effectivePrice)}</span>
                      {item.discountPrice && <span className={styles.itemOriginal}>{money(item.price)}</span>}
                    </div>
                  </div>
                  <QuantityStepper value={item.quantity} onChange={value => updateQuantity(item.productId, value)} label={tr('{name}: quantity', { name: item.productName })} />
                  <span className={styles.itemTotal}>{money(effectivePrice * item.quantity)}</span>
                  <button className={styles.removeBtn} aria-label={tr('Remove')} onClick={() => removeItem(item.productId)}>
                    <Trash2 size={16} />
                  </button>
                </motion.div>
              );
            })}
            <div className={styles.cartActions}>
              <Link href="/products" className="btn btn-ghost btn-sm"><ArrowLeft size={16} /> {tr('Continue shopping')}</Link>
              <button className="btn btn-ghost btn-sm" onClick={clearCart}><Trash2 size={14} /> {tr('Clear cart')}</button>
            </div>
          </div>

          {/* Summary */}
          <div className={styles.summary}>
            <div className={styles.summaryCard}>
              <h3>{tr('Order summary')}</h3>
              <div className="divider" style={{ margin: '16px 0' }} />
              <div className={styles.summaryRow}>
                <span>{tr('Subtotal ({count} items)', { count: count() })}</span>
                <span>{money(totalAmount)}</span>
              </div>
              <div className={styles.summaryRow}>
                <span>{tr('Delivery charge')}</span>
                <span style={{ textAlign: 'right' }}>
                  {rates
                    ? <>{tr('{price} inside Dhaka', { price: money(rates.insideDhaka) })}<br />{tr('{price} outside Dhaka', { price: money(rates.outsideDhaka) })}</>
                    : tr('Confirmed by phone')}
                </span>
              </div>
              <div className="divider" style={{ margin: '16px 0' }} />
              <div className={`${styles.summaryRow} ${styles.totalRow}`}>
                <span>{tr('Total before delivery')}</span>
                <span>{money(totalAmount)}</span>
              </div>
              <Link href="/checkout" className="btn btn-primary btn-lg w-full" style={{ marginTop: 16, justifyContent: 'center' }}>
                {tr('Proceed to checkout')}
              </Link>
              <div className={styles.trustRow}>
                <span><ShieldCheck size={14} /> {tr('Secure checkout')}</span>
                <span><Truck size={14} /> {tr('Nationwide delivery')}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
