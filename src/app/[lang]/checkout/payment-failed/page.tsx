'use client';
import { Suspense } from 'react';
import { useSearchParams } from '@/i18n/navigation';
import Link from '@/i18n/Link';
import { XCircle, ShoppingCart, MessageCircle } from 'lucide-react';
import styles from '../success/success.module.css';

const MESSAGES: Record<string, { title: string; body: string }> = {
  cancelled: {
    title: 'Payment Cancelled',
    body: 'You cancelled the payment, so the order was not completed. Your cart is still saved. You can try again or choose Cash on Delivery.',
  },
  failed: {
    title: 'Payment Failed',
    body: 'The payment did not go through, and nothing was charged for this order. Your cart is still saved, so you can try again.',
  },
  unverified: {
    title: 'Payment Not Confirmed Yet',
    body: 'We could not confirm this payment with the gateway. If money was deducted, contact us with your order number and we will sort it out.',
  },
};

function FailedContent() {
  const params = useSearchParams();
  const orderNumber = params.get('orderNumber');
  const msg = MESSAGES[params.get('reason') ?? ''] ?? MESSAGES.failed;
  const gatewayMessage = params.get('message')?.slice(0, 150);

  return (
    <div className={styles.card}>
      <XCircle size={72} className={styles.icon} style={{ color: 'var(--color-error)' }} />
      <h1>{msg.title}</h1>
      <p className="text-muted">{msg.body}</p>
      {(orderNumber || gatewayMessage) && (
        <div className={styles.orderInfo} style={{ flexWrap: 'wrap' }}>
          {orderNumber && (
            <div className={styles.infoItem}>
              <span className={styles.infoLabel}>Order Number</span>
              <span className={styles.infoValue}>#{orderNumber}</span>
            </div>
          )}
          {gatewayMessage && (
            <div className={styles.infoItem}>
              <span className={styles.infoLabel}>Reason from payment gateway</span>
              <span className={styles.infoValue} style={{ color: 'var(--color-error)' }}>{gatewayMessage}</span>
            </div>
          )}
        </div>
      )}
      <div className={styles.actions}>
        <Link href="/checkout" className="btn btn-primary btn-lg">
          <ShoppingCart size={18} /> Try Again
        </Link>
        <Link href="/contact" className="btn btn-outline">
          <MessageCircle size={18} /> Contact Support
        </Link>
      </div>
    </div>
  );
}

export default function PaymentFailedPage() {
  return (
    <div className={styles.successPage}>
      <div className="container">
        <Suspense fallback={<div className={styles.card}><h1>Payment not completed</h1></div>}>
          <FailedContent />
        </Suspense>
      </div>
    </div>
  );
}
