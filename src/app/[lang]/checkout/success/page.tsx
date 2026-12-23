'use client';
import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from '@/i18n/navigation';
import Link from '@/i18n/Link';
import { CheckCircle2, ArrowRight, Package, Star } from 'lucide-react';
import { motion } from 'framer-motion';
import PostOrderReviewModal, { PurchasedProductItem } from '@/components/reviews/PostOrderReviewModal';
import { useCartStore } from '@/store/useCartStore';
import { useT } from '@/i18n/LocaleProvider';
import { OrderAccess, ordersApi } from '@/lib/api';
import { finishPurchase, loadOrderAccess, loadPendingPurchase } from '@/lib/checkoutStorage';
import ShowInvoiceButton from '@/components/invoice/ShowInvoiceButton';
import styles from './success.module.css';

function SuccessContent() {
  const searchParams = useSearchParams();
  const t = useT().success;
  const orderNumberParam = searchParams.get('orderNumber');
  const paidOnline = searchParams.get('paid') === '1';
  const clearCart = useCartStore(s => s.clearCart);
  const displayOrderNumber = orderNumberParam && `#${orderNumberParam.replace(/^#/, '')}`;

  const [reviewItems, setReviewItems] = useState<PurchasedProductItem[]>([]);
  const [invoiceAccess, setInvoiceAccess] = useState<OrderAccess | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sessionStorage is only readable after mount
    setInvoiceAccess(loadOrderAccess(orderNumberParam));
  }, [orderNumberParam]);
  const [showReviewModal, setShowReviewModal] = useState(false);

  // Back from SSLCommerz with a validated payment: now it's safe to clear the cart and count the purchase.
  useEffect(() => {
    if (!paidOnline) return;
    const pending = loadPendingPurchase();
    if (pending) finishPurchase(pending);
    clearCart();
  }, [paidOnline, clearCart]);

  useEffect(() => {
    try {
      const stored = sessionStorage.getItem('et_last_order_items');
      if (stored) {
        const parsed = JSON.parse(stored) as PurchasedProductItem[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          setReviewItems(parsed);
          // Show review modal smoothly after page intro
          const timer = setTimeout(() => {
            setShowReviewModal(true);
          }, 800);
          return () => clearTimeout(timer);
        }
      }
    } catch {}
  }, []);

  const handleCloseModal = () => {
    setShowReviewModal(false);
    try {
      sessionStorage.removeItem('et_last_order_items');
    } catch {}
  };

  return (
    <>
      <div className={styles.card}>
        <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.2, type: 'spring', stiffness: 200 }}>
          <CheckCircle2 size={72} className={styles.icon} />
        </motion.div>
        <h1>{t.title}</h1>
        <p className="text-muted">{paidOnline ? t.paidBody : t.body}</p>
        <div className={styles.orderInfo}>
          {displayOrderNumber && (
            <div className={styles.infoItem}>
              <span className={styles.infoLabel}>{t.orderNumber}</span>
              <span className={styles.infoValue}>{displayOrderNumber}</span>
            </div>
          )}
          <div className={styles.infoItem}>
            <span className={styles.infoLabel}>{t.status}</span>
            {paidOnline
              ? <span className="badge badge-success">{t.paid}</span>
              : <span className="badge badge-warning">{t.placed}</span>}
          </div>
        </div>

        {invoiceAccess && (
          <div style={{ margin: '8px 0 16px' }}>
            <ShowInvoiceButton
              className="btn btn-outline"
              loadOrder={() => ordersApi.getInvoiceOrder(invoiceAccess.orderNumber, invoiceAccess.token).then(r => r.data)}
            />
          </div>
        )}

        {reviewItems.length > 0 && !showReviewModal && (
          <div style={{ margin: '8px 0 16px' }}>
            <button
              type="button"
              className="btn btn-outline"
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
              onClick={() => setShowReviewModal(true)}
            >
              <Star size={16} color="var(--color-gold)" /> {t.review}
            </button>
          </div>
        )}

        <div className={styles.actions}>
          <Link href="/products" className="btn btn-primary btn-lg">
            {t.more} <ArrowRight size={18} />
          </Link>
          <Link href="/" className="btn btn-outline">
            <Package size={18} /> {t.home}
          </Link>
        </div>
      </div>

      <PostOrderReviewModal
        isOpen={showReviewModal}
        items={reviewItems}
        onClose={handleCloseModal}
      />
    </>
  );
}

export default function CheckoutSuccessPage() {
  return (
    <div className={styles.successPage}>
      <div className="container">
        <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.5 }}>
          <Suspense fallback={null}>
            <SuccessContent />
          </Suspense>
        </motion.div>
      </div>
    </div>
  );
}
