'use client';

import Link from '@/i18n/Link';
import { useRouter } from '@/i18n/navigation';
import { Fragment, useEffect, useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { OrderDto, ordersApi } from '@/lib/api';
import { useAuthStore } from '@/store/useAuthStore';
import { Skeleton } from '@/components/ui/Skeleton';
import OrderDetailPanel from '@/components/orders/OrderDetailPanel';
import ShowInvoiceButton from '@/components/invoice/ShowInvoiceButton';
import styles from '../account.module.css';

function formatOrderNumber(order: OrderDto) {
  return order.orderNumber
    ? (order.orderNumber.startsWith('#') ? order.orderNumber : `#${order.orderNumber}`)
    : `#ET-${String(order.id).padStart(6, '0')}`;
}

function summarizeLines(order: OrderDto) {
  const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
  return [
    order.items?.length ? plural(order.items.length, 'item') : null,
    order.packages?.length ? plural(order.packages.length, 'package') : null,
    order.services?.length ? plural(order.services.length, 'service') : null,
  ].filter(Boolean).join(', ') || '—';
}

function PaymentCell({ order }: { order: OrderDto }) {
  const isEmi = order.isEmi || order.paymentMethod?.toLowerCase() === 'emi';
  if (!isEmi) {
    return (
      <span style={{ textTransform: 'capitalize', fontSize: '0.85rem' }}>
        {order.paymentMethod ? (order.paymentMethod === 'cod' ? 'Cash on Delivery' : order.paymentMethod) : 'Standard'}
      </span>
    );
  }
  const totalTenure = order.emiTenureMonths || 12;
  const completed = order.emiCompletedMonths || 0;
  const pct = Math.min(100, Math.round((completed / totalTenure) * 100));
  return (
    <div className={styles.emiTracker}>
      <div className={styles.emiProgressHeader}>
        <span className={styles.emiBadge}>EMI: {completed}/{totalTenure} Paid</span>
        <span>{pct}%</span>
      </div>
      <div className={styles.progressBarTrack}>
        <div className={styles.progressBarFill} style={{ width: `${pct}%` }} />
      </div>
      <div className={styles.emiMonthlyText}>
        {order.emiMonthlyAmount ? `৳${order.emiMonthlyAmount.toLocaleString()}/mo` : ''} {order.emiBank ? `• ${order.emiBank}` : ''}
      </div>
    </div>
  );
}

export default function AccountOrdersPage() {
  const router = useRouter();
  const { isAuthenticated, isHydrated } = useAuthStore();
  const [orders, setOrders] = useState<OrderDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const toggle = (id: number) => setExpandedId(cur => (cur === id ? null : id));

  useEffect(() => {
    if (!isHydrated) return;

    if (!isAuthenticated) {
      router.replace('/auth/login');
      return;
    }

    ordersApi.getMyOrders()
      .then(res => setOrders(res.data ?? []))
      .catch(() => setOrders([]))
      .finally(() => setLoading(false));
  }, [isHydrated, isAuthenticated, router]);

  if (!isHydrated || !isAuthenticated) {
    return null;
  }

  return (
    <div className={styles.accountPage}>
      <div className="container">
        <div className={styles.header}>
          <h1>My Orders</h1>
          <p className={styles.muted}>Track your placed orders and statuses.</p>
        </div>

        <div className={styles.card}>
          {loading ? (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Date</th>
                    <th>Status</th>
                    <th>Payment / EMI Progress</th>
                    <th>Total</th>
                    <th>Items</th>
                  </tr>
                </thead>
                <tbody>
                  {Array.from({ length: 4 }).map((_, i) => (
                    <tr key={`order-skeleton-${i}`}>
                      <td><Skeleton width="4rem" /></td>
                      <td><Skeleton width="5rem" /></td>
                      <td><Skeleton width="4rem" /></td>
                      <td><Skeleton width="8rem" /></td>
                      <td><Skeleton width="4rem" /></td>
                      <td><Skeleton width="3rem" /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : orders.length === 0 ? (
            <>
              <p className={styles.muted}>You have no orders yet.</p>
              <div className={styles.actions}>
                <Link href="/products" className="btn btn-primary">Shop Products</Link>
              </div>
            </>
          ) : (
            <>
              <div className={`${styles.tableWrap} ${styles.ordersTable}`}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Order</th>
                      <th>Date</th>
                      <th>Status</th>
                      <th>Payment / EMI Progress</th>
                      <th>Total</th>
                      <th>Items</th>
                    </tr>
                  </thead>
                  <tbody>
                    {orders.map(order => {
                      const open = expandedId === order.id;
                      return (
                        <Fragment key={order.id}>
                          <tr>
                            <td>
                              <button type="button" className={styles.orderToggle} onClick={() => toggle(order.id)} aria-expanded={open}>
                                {open ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                                <strong>{formatOrderNumber(order)}</strong>
                              </button>
                            </td>
                            <td>{new Date(order.createdAt).toLocaleDateString()}</td>
                            <td><span className={styles.badge}>{order.status}</span></td>
                            <td><PaymentCell order={order} /></td>
                            <td><strong>৳{order.totalAmount.toLocaleString()}</strong></td>
                            <td>
                              <button type="button" className={styles.linkButton} onClick={() => toggle(order.id)}>
                                {summarizeLines(order)} · {open ? 'hide' : 'view'} details
                              </button>
                              <div style={{ marginTop: 6 }}>
                                <ShowInvoiceButton order={order} />
                              </div>
                            </td>
                          </tr>
                          {open && (
                            <tr className={styles.detailRow}>
                              <td colSpan={6}><OrderDetailPanel order={order} showAdminNote={false} showSide={false} /></td>
                            </tr>
                          )}
                        </Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <ul className={styles.orderCards}>
                {orders.map(order => {
                  const open = expandedId === order.id;
                  return (
                    <li key={order.id} className={styles.orderCard}>
                      <div className={styles.orderCardTop}>
                        <strong>{formatOrderNumber(order)}</strong>
                        <span className={styles.badge}>{order.status}</span>
                      </div>
                      <div className={styles.orderCardMeta}>
                        <span>{new Date(order.createdAt).toLocaleDateString()}</span>
                        <strong>৳{order.totalAmount.toLocaleString()}</strong>
                      </div>
                      <div className={styles.muted} style={{ fontSize: '0.8rem' }}>{summarizeLines(order)}</div>
                      <button
                        type="button"
                        className={styles.orderCardToggle}
                        onClick={() => toggle(order.id)}
                        aria-expanded={open}
                      >
                        {open ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                        {open ? 'Hide details' : 'View details'}
                      </button>
                      <ShowInvoiceButton order={order} className={`btn btn-outline btn-sm ${styles.orderCardInvoice}`} />
                      {open && (
                        <div className={styles.orderCardDetail}>
                          <OrderDetailPanel order={order} showAdminNote={false} showSide={false} />
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
