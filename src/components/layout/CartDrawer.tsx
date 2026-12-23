'use client';
import { X, Trash2, ShoppingBag, Package } from 'lucide-react';
import Link from '@/i18n/Link';
import Image from 'next/image';
import { useCartStore } from '@/store/useCartStore';
import { useLocale, useTr } from '@/i18n/LocaleProvider';
import { formatTaka } from '@/lib/money';
import { useDeliveryRates } from '@/hooks/useDeliveryRates';
import { getImageUrl } from '@/lib/imageUrl';
import { aggregatePackageItems } from '@/lib/packageItems';
import QuantityStepper from '@/components/ui/QuantityStepper';
import styles from './CartDrawer.module.css';

export default function CartDrawer() {
  const tr = useTr();
  const { items, packages, isOpen, closeCart, removeItem, updateQuantity, removePackage, updatePackageQuantity, total } = useCartStore();

  const rates = useDeliveryRates();
  const locale = useLocale();

  if (!isOpen) return null;

  const formatPrice = (p: number) => formatTaka(p, locale);
  const lineCount = items.length + packages.length;

  return (
    <>
      <div className={styles.overlay} onClick={closeCart} />
      <div className={styles.drawer}>
        <div className={styles.header}>
          <div className={styles.title}>
            <ShoppingBag size={20} />
            {tr('Shopping cart')}
            {lineCount > 0 && <span className={styles.count}>{lineCount}</span>}
          </div>
          <button onClick={closeCart} className={styles.closeBtn} aria-label={tr('Close')}><X size={20} /></button>
        </div>

        {lineCount === 0 ? (
          <div className={styles.empty}>
            <ShoppingBag size={48} />
            <p>{tr('Your cart is empty')}</p>
            <Link href="/products" className="btn btn-primary" onClick={closeCart}>{tr('Browse products')}</Link>
          </div>
        ) : (
          <>
            <div className={styles.items}>
              {packages.map(pkg => (
                <div key={`pkg-${pkg.packageId}`} className={styles.packageLine}>
                  <div className={styles.packageTop}>
                    <div className={styles.packageThumb}>
                      {pkg.imageUrl ? (
                        <Image src={pkg.imageUrl} alt={pkg.name} fill sizes="40px" style={{ objectFit: 'cover' }} />
                      ) : (
                        <Package size={16} />
                      )}
                    </div>
                    <div className={styles.packageTopInfo}>
                      <span className={styles.packageBadge}><Package size={11} /> {tr('Package')}</span>
                      <span className={styles.packageLineName} title={pkg.name}>{pkg.name}</span>
                    </div>
                    <button onClick={() => removePackage(pkg.packageId)} className={styles.removeBtn} aria-label={tr('Remove')}><Trash2 size={15} /></button>
                  </div>
                  <div className={styles.packageComponents}>
                    {aggregatePackageItems(pkg.items).map(item => (
                      <div key={`${pkg.packageId}-${item.productId}`} className={styles.packageComponent}>
                        <div className={styles.packageComponentThumb}>
                          {item.imageUrl ? (
                            <Image src={getImageUrl(item.imageUrl)!} alt="" fill sizes="26px" style={{ objectFit: 'cover' }} />
                          ) : (
                            <Package size={12} />
                          )}
                        </div>
                        <span className={styles.packageComponentName}>{item.productName}</span>
                        {item.quantity > 1 && <span className={styles.packageComponentCount}>×{item.quantity}</span>}
                      </div>
                    ))}
                  </div>
                  <div className={styles.packageBottom}>
                    <QuantityStepper value={pkg.quantity} onChange={value => updatePackageQuantity(pkg.packageId, value)} label={tr('{name}: quantity', { name: pkg.name })} />
                    <div className={styles.packagePriceLine}>
                      {pkg.regularPrice > pkg.packagePrice && (
                        <span className={styles.packageRegularStrike}>{formatPrice(pkg.regularPrice * pkg.quantity)}</span>
                      )}
                      <span className={styles.subtotal}>{formatPrice(pkg.packagePrice * pkg.quantity)}</span>
                    </div>
                  </div>
                </div>
              ))}
              {items.map(item => (
                <div key={item.productId} className={styles.item}>
                  <div className={styles.imgWrap}>
                    {item.imageUrl ? (
                      <Image src={item.imageUrl} alt={item.productName} fill sizes="60px" style={{ objectFit: 'cover' }} />
                    ) : (
                      <div className={styles.imgPlaceholder}><ShoppingBag size={20} /></div>
                    )}
                  </div>
                  <div className={styles.itemInfo}>
                    <p className={styles.itemName} title={item.productName}>{item.productName}</p>
                    <p className={styles.itemPrice}>{formatPrice((item.discountPrice ?? item.price))}</p>
                    <QuantityStepper value={item.quantity} onChange={value => updateQuantity(item.productId, value)} label={tr('{name}: quantity', { name: item.productName })} />
                  </div>
                  <div className={styles.itemRight}>
                    <p className={styles.subtotal}>{formatPrice((item.discountPrice ?? item.price) * item.quantity)}</p>
                    <button onClick={() => removeItem(item.productId)} className={styles.removeBtn} aria-label={tr('Remove')}><Trash2 size={15} /></button>
                  </div>
                </div>
              ))}
            </div>

            <div className={styles.footer}>
              <div className={styles.totalsRow}>
                <span>{tr('Subtotal')}</span>
                <span className={styles.totalAmount}>{formatPrice(total())}</span>
              </div>
              <p className={styles.shipping}>
                {rates
                  ? tr('Delivery: {inside} inside Dhaka, {outside} outside', { inside: formatPrice(rates.insideDhaka), outside: formatPrice(rates.outsideDhaka) })
                  : tr('Delivery charge confirmed by phone')}
              </p>
              <Link href="/checkout" className="btn btn-primary w-full" onClick={closeCart}>
                {tr('Proceed to checkout')}
              </Link>
              <Link href="/cart" className="btn btn-outline w-full" onClick={closeCart}>
                {tr('View cart')}
              </Link>
            </div>
          </>
        )}
      </div>
    </>
  );
}
