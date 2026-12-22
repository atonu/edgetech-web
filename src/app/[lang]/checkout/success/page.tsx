'use client';
import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from '@/i18n/navigation';
import Link from '@/i18n/Link';
import { CheckCircle2, ArrowRight, Package, Star } from 'lucide-react';
import { motion } from 'framer-motion';
import PostOrderReviewModal, { PurchasedProductItem } from '@/components/reviews/PostOrderReviewModal';
import { useCartStore } from '@/store/useCartStore';
import { ordersApi } from '@/lib/api';
import ShowInvoiceButton from '@/components/invoice/ShowInvoiceButton';
import { trackPurchase } from '@/lib/gtm';
import styles from './success.module.css';

function SuccessContent() {
  const searchParams = useSearchParams();
  const orderNumberParam = searchParams.get('orderNumber');
  const paidOnline = searchParams.get('paid') === '1';
  const clearCart = useCartStore(s => s.clearCart);
  const displayOrderNumber = orderNumberParam
    ? (orderNumberParam.startsWith('#') ? orderNumberParam : `#${orderNumberParam}`)
    : `#ET-${Date.now().toString().slice(-6)}`;

  const [reviewItems, setReviewItems] = useState<PurchasedProductItem[]>([]);
  const [invoiceAccess, setInvoiceAccess] = useState<{ orderNumber: string; token: string } | null>(null);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem('et_invoice_access');
      if (!raw || !orderNumberParam) return;
      const access = JSON.parse(raw) as { orderNumber?: string; token?: string };
      const same = (a?: string) => a?.replace(/^#/, '') === orderNumberParam.replace(/^#/, '');
      // eslint-disable-next-line react-hooks/set-state-in-effect -- sessionStorage is only readable after mount
      if (access.token && same(access.orderNumber)) setInvoiceAccess({ orderNumber: access.orderNumber!, token: access.token });
    } catch {}
  }, [orderNumberParam]);
  const [showReviewModal, setShowReviewModal] = useState(false);

  // Back from SSLCommerz with a validated payment: now it's safe to clear the cart and count the purchase.
  useEffect(() => {
    if (!paidOnline) return;
    try {
      const pending = sessionStorage.getItem('et_pending_purchase');
      if (pending) {
        const { purchase, reviewItems: pendingReviewItems } = JSON.parse(pending);
        sessionStorage.removeItem('et_pending_purchase');
        if (purchase) trackPurchase(purchase);
        if (Array.isArray(pendingReviewItems) && pendingReviewItems.length > 0) {
          sessionStorage.setItem('et_last_order_items', JSON.stringify(pendingReviewItems));
        }
      }
    } catch {}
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
        <h1>Order Placed Successfully!</h1>
        <p className="text-muted">Thank you for your purchase. Your order has been received and is being processed.</p>
        <div className={styles.orderInfo}>
          <div className={styles.infoItem}>
            <span className={styles.infoLabel}>Order Number</span>
            <span className={styles.infoValue}>{displayOrderNumber}</span>
          </div>
          <div className={styles.infoItem}>
            <span className={styles.infoLabel}>Status</span>
            {paidOnline
              ? <span className="badge badge-success">Paid</span>
              : <span className="badge badge-warning">Placed</span>}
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
              <Star size={16} color="var(--color-gold)" /> Rate & Review Ordered Items
            </button>
          </div>
        )}

        <div className={styles.actions}>
          <Link href="/products" className="btn btn-primary btn-lg">
            Continue Shopping <ArrowRight size={18} />
          </Link>
          <Link href="/" className="btn btn-outline">
            <Package size={18} /> Go to Homepage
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
          <Suspense fallback={<div className={styles.card}><h1>Order Placed Successfully!</h1></div>}>
            <SuccessContent />
          </Suspense>
        </motion.div>
      </div>
    </div>
  );
}
