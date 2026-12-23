'use client';

import { useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { useLocale, useTr } from '@/i18n/LocaleProvider';
import type { OrderDto } from '@/lib/api';
import { formatTaka } from '@/lib/money';
import ShowInvoiceButton from '@/components/invoice/ShowInvoiceButton';
import OrderDetailPanel from './OrderDetailPanel';
import styles from './OrderCard.module.css';

export function formatOrderNumber(order: OrderDto) {
  return order.orderNumber
    ? (order.orderNumber.startsWith('#') ? order.orderNumber : `#${order.orderNumber}`)
    : `#ET-${String(order.id).padStart(6, '0')}`;
}

/** "2 items, 1 package" */
export function summarizeLines(order: OrderDto, tr: ReturnType<typeof useTr>) {
  const plural = (count: number, word: string) => tr(count === 1 ? `{count} ${word}` : `{count} ${word}s`, { count });
  return [
    order.items?.length ? plural(order.items.length, 'item') : null,
    order.packages?.length ? plural(order.packages.length, 'package') : null,
    order.services?.length ? plural(order.services.length, 'service') : null,
  ].filter(Boolean).join(', ') || '—';
}

export const orderStatusText = (status: string) => (status === 'InProgress' ? 'In progress' : status);

interface Props {
  order: OrderDto;
  /** Admin > Orders: the details also show the customer, address, payment and notes. */
  admin?: boolean;
  /** Buttons or fields under the summary. */
  children?: React.ReactNode;
}

/** One order on a small screen. Shared by My Account > Orders and Admin > Orders. */
export default function OrderCard({ order, admin = false, children }: Props) {
  const tr = useTr();
  const locale = useLocale();
  const [open, setOpen] = useState(false);

  return (
    <li className={styles.card}>
      <div className={styles.row}>
        <strong>{formatOrderNumber(order)}</strong>
        <span className={styles.badge}>{tr(orderStatusText(order.status))}</span>
      </div>
      <div className={styles.row}>
        <span>{new Date(order.createdAt).toLocaleDateString(locale === 'bn' ? 'bn-BD' : 'en-GB')}</span>
        <strong>{formatTaka(order.totalAmount, locale)}</strong>
      </div>
      <div className={styles.summary}>{summarizeLines(order, tr)}</div>
      {children}
      <div className={styles.row}>
        <button type="button" className={styles.toggle} onClick={() => setOpen(value => !value)} aria-expanded={open}>
          {open ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
          {open ? tr('Hide details') : tr('View details')}
        </button>
        <ShowInvoiceButton order={order} />
      </div>
      {open && (
        <div className={styles.detail}>
          <OrderDetailPanel order={order} showAdminNote={admin} showSide={admin} />
        </div>
      )}
    </li>
  );
}
