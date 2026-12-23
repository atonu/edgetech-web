'use client';

import Link from '@/i18n/Link';
import { useRouter } from '@/i18n/navigation';
import { Fragment, useEffect, useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { OrderDto, ordersApi } from '@/lib/api';
import { useLocale, useTr } from '@/i18n/LocaleProvider';
import { formatTaka } from '@/lib/money';
import { useAuthStore } from '@/store/useAuthStore';
import { Skeleton } from '@/components/ui/Skeleton';
import OrderDetailPanel from '@/components/orders/OrderDetailPanel';
import ShowInvoiceButton from '@/components/invoice/ShowInvoiceButton';
import styles from '../account.module.css';

const orderStatusText: Record<string, string> = { InProgress: 'In progress' };

function formatOrderNumber(order: OrderDto) {
  return order.orderNumber
    ? (order.orderNumber.startsWith('#') ? order.orderNumber : `#${order.orderNumber}`)
    : `#ET-${String(order.id).padStart(6, '0')}`;
}

function summarizeLines(order: OrderDto, tr: ReturnType<typeof useTr>) {
  const plural = (count: number, word: string) => tr(count === 1 ? `{count} ${word}` : `{count} ${word}s`, { count });
  return [
    order.items?.length ? plural(order.items.length, 'item') : null,
    order.packages?.length ? plural(order.packages.length, 'package') : null,
    order.services?.length ? plural(order.services.length, 'service') : null,
  ].filter(Boolean).join(', ') || '—';
}

function PaymentCell({ order }: { order: OrderDto }) {
  const tr = useTr();
  const locale = useLocale();
  const isEmi = order.isEmi || order.paymentMethod?.toLowerCase() === 'emi';
  if (!isEmi) {
    return (
      <span style={{ textTransform: 'capitalize', fontSize: '0.85rem' }}>
        {order.paymentMethod === 'cod' ? tr('Cash on Delivery') : order.paymentMethod}
      </span>
    );
  }
  const totalTenure = order.emiTenureMonths || 12;
  const completed = order.emiCompletedMonths || 0;
  const pct = Math.min(100, Math.round((completed / totalTenure) * 100));
  return (
    <div className={styles.emiTracker}>
      <div className={styles.emiProgressHeader}>
        <span className={styles.emiBadge}>{tr('EMI: {paid} of {total} paid', { paid: completed, total: totalTenure })}</span>
        <span>{pct}%</span>
      </div>
      <div className={styles.progressBarTrack}>
        <div className={styles.progressBarFill} style={{ width: `${pct}%` }} />
      </div>
      <div className={styles.emiMonthlyText}>
        {order.emiMonthlyAmount ? tr('{price} a month', { price: formatTaka(order.emiMonthlyAmount, locale) }) : ''} {order.emiBank ? `• ${order.emiBank}` : ''}
      </div>
    </div>
  );
}

/** Online orders from the last 7 days whose payment did not go through. The API checks this again. */
function canPayAgain(order: OrderDto) {
  const online = ['bkash', 'card', 'emi'].includes(order.paymentMethod?.toLowerCase() ?? '');
  const recent = Date.now() - new Date(order.createdAt).getTime() < 7 * 24 * 60 * 60 * 1000;
  const unpaid = order.status === 'Cancelled'
    ? order.paymentStatus === 'Failed' || order.paymentStatus === 'Cancelled'
    : order.status === 'Placed' && order.paymentStatus === 'Pending';
  return online && recent && unpaid && !!order.orderNumber;
}

function PayAgainLink({ order }: { order: OrderDto }) {
  const tr = useTr();
  const reason = order.status === 'Cancelled' ? 'failed' : 'pending';
  return (
    <Link
      href={`/checkout/payment-failed?orderNumber=${encodeURIComponent(order.orderNumber!)}&reason=${reason}`}
      className="btn btn-primary btn-sm"
      style={{ marginTop: 6 }}
    >
      {tr('Pay now')}
    </Link>
  );
}

export default function AccountOrdersPage() {
  const tr = useTr();
  const router = useRouter();
  const locale = useLocale();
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
          <h1>{tr('My orders')}</h1>
          <p className={styles.muted}>{tr('Follow your orders here.')}</p>
        </div>

        <div className={styles.card}>
          {loading ? (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>{tr('Order')}</th>
                    <th>{tr('Date')}</th>
                    <th>{tr('Status')}</th>
                    <th>{tr('Payment')}</th>
                    <th>{tr('Total')}</th>
                    <th>{tr('Items')}</th>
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
              <p className={styles.muted}>{tr('You have no orders yet.')}</p>
              <div className={styles.actions}>
                <Link href="/products" className="btn btn-primary">{tr('Shop products')}</Link>
              </div>
            </>
          ) : (
            <>
              <div className={`${styles.tableWrap} ${styles.ordersTable}`}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>{tr('Order')}</th>
                      <th>{tr('Date')}</th>
                      <th>{tr('Status')}</th>
                      <th>{tr('Payment')}</th>
                      <th>{tr('Total')}</th>
                      <th>{tr('Items')}</th>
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
                            <td>{new Date(order.createdAt).toLocaleDateString(locale === 'bn' ? 'bn-BD' : 'en-GB')}</td>
                            <td><span className={styles.badge}>{tr(orderStatusText[order.status] ?? order.status)}</span></td>
                            <td><PaymentCell order={order} /></td>
                            <td><strong>{formatTaka(order.totalAmount, locale)}</strong></td>
                            <td>
                              <button type="button" className={styles.linkButton} onClick={() => toggle(order.id)}>
                                {summarizeLines(order, tr)} · {open ? tr('Hide details') : tr('View details')}
                              </button>
                              <div style={{ marginTop: 6 }}>
                                <ShowInvoiceButton order={order} />
                                {canPayAgain(order) && <PayAgainLink order={order} />}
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
                        <span className={styles.badge}>{tr(orderStatusText[order.status] ?? order.status)}</span>
                      </div>
                      <div className={styles.orderCardMeta}>
                        <span>{new Date(order.createdAt).toLocaleDateString(locale === 'bn' ? 'bn-BD' : 'en-GB')}</span>
                        <strong>{formatTaka(order.totalAmount, locale)}</strong>
                      </div>
                      <div className={styles.muted} style={{ fontSize: '0.8rem' }}>{summarizeLines(order, tr)}</div>
                      <button
                        type="button"
                        className={styles.orderCardToggle}
                        onClick={() => toggle(order.id)}
                        aria-expanded={open}
                      >
                        {open ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                        {open ? tr('Hide details') : tr('View details')}
                      </button>
                      <ShowInvoiceButton order={order} className={`btn btn-outline btn-sm ${styles.orderCardInvoice}`} />
                      {canPayAgain(order) && <PayAgainLink order={order} />}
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
