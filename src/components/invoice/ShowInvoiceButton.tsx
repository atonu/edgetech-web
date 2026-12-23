'use client';

import { useTr } from '@/i18n/LocaleProvider';
import { useState } from 'react';
import { FileText } from 'lucide-react';
import type { OrderDto } from '@/lib/api';
import InvoiceModal from './InvoiceModal';

/** A "Show invoice" button that opens the invoice with its PDF/PNG downloads. */
export default function ShowInvoiceButton({
  order,
  loadOrder,
  className = 'btn btn-outline btn-sm',
  label = 'Show invoice',
}: {
  order?: OrderDto;
  loadOrder?: () => Promise<OrderDto>;
  className?: string;
  label?: string;
}) {
  const tr = useTr();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
        <FileText size={15} /> {tr(label)}
      </button>
      {open && <InvoiceModal order={order} loadOrder={loadOrder} onClose={() => setOpen(false)} />}
    </>
  );
}
