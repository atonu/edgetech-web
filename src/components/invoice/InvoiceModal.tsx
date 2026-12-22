'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, FileImage, FileText, X } from 'lucide-react';
import toast from 'react-hot-toast';
import type { OrderDto } from '@/lib/api';
import { useInvoiceConfig } from '@/lib/invoice/useInvoiceConfig';
import { invoiceNumberFor } from '@/lib/invoice/compute';
import { downloadInvoicePdf, downloadInvoicePng } from '@/lib/invoice/download';
import type { InvoiceConfig } from '@/lib/invoice/config';
import InvoiceDocument, { invoicePageWidthPx } from './InvoiceDocument';
import styles from './InvoiceModal.module.css';

/** Shows an invoice scaled to fit its container, at full size underneath for export. */
export function ScaledInvoice({
  order,
  config,
  docRef,
}: {
  order: OrderDto;
  config: InvoiceConfig;
  docRef?: React.Ref<HTMLDivElement>;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [height, setHeight] = useState<number | undefined>(undefined);
  const pageWidth = invoicePageWidthPx(config);

  useLayoutEffect(() => {
    const box = boxRef.current;
    const inner = innerRef.current;
    if (!box || !inner) return;
    const update = () => {
      const s = Math.min(1, box.clientWidth / pageWidth);
      setScale(s);
      setHeight(inner.offsetHeight * s);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(box);
    ro.observe(inner);
    return () => ro.disconnect();
  }, [pageWidth]);

  return (
    <div ref={boxRef} className={styles.scaleBox} style={{ height }}>
      <div ref={innerRef} className={styles.scaleInner} style={{ width: pageWidth, transform: `scale(${scale})` }}>
        <InvoiceDocument ref={docRef} order={order} config={config} />
      </div>
    </div>
  );
}

export default function InvoiceModal({
  order: givenOrder,
  loadOrder,
  onClose,
}: {
  order?: OrderDto;
  /** For when the order is not loaded yet (order confirmation page). */
  loadOrder?: () => Promise<OrderDto>;
  onClose: () => void;
}) {
  const config = useInvoiceConfig();
  const [order, setOrder] = useState<OrderDto | null>(givenOrder ?? null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<'pdf' | 'png' | null>(null);
  const docRef = useRef<HTMLDivElement>(null);
  const loadRef = useRef(loadOrder);

  useEffect(() => {
    const load = loadRef.current;
    if (givenOrder || !load) return;
    let alive = true;
    load()
      .then(o => { if (alive) setOrder(o); })
      .catch(() => { if (alive) setError('We could not load this invoice. Please try again from My Account > Orders.'); });
    return () => { alive = false; };
  }, [givenOrder]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  const download = async (kind: 'pdf' | 'png') => {
    if (!docRef.current || !order || !config) return;
    setBusy(kind);
    try {
      const name = invoiceNumberFor(order, config);
      if (kind === 'pdf') await downloadInvoicePdf(docRef.current, name, config);
      else await downloadInvoicePng(docRef.current, name);
    } catch {
      toast.error(`Could not create the ${kind.toUpperCase()}. Please try again.`);
    } finally {
      setBusy(null);
    }
  };

  const ready = !!order && !!config;

  return createPortal(
    <div className={styles.overlay} onClick={onClose} role="presentation">
      <div className={styles.dialog} role="dialog" aria-modal="true" aria-label="Invoice" onClick={e => e.stopPropagation()}>
        <div className={styles.toolbar}>
          <div className={styles.toolbarTitle}>
            <FileText size={18} />
            <span>Invoice{ready ? ` ${invoiceNumberFor(order, config)}` : ''}</span>
          </div>
          <div className={styles.toolbarActions}>
            <button type="button" className="btn btn-primary btn-sm" disabled={!ready || !!busy} onClick={() => download('pdf')}>
              <Download size={15} /> {busy === 'pdf' ? 'Preparing…' : 'PDF'}
            </button>
            <button type="button" className="btn btn-outline btn-sm" disabled={!ready || !!busy} onClick={() => download('png')}>
              <FileImage size={15} /> {busy === 'png' ? 'Preparing…' : 'Image'}
            </button>
            <button type="button" className={styles.close} onClick={onClose} aria-label="Close invoice">
              <X size={20} />
            </button>
          </div>
        </div>
        <div className={styles.body}>
          {error ? (
            <div className={styles.message}>{error}</div>
          ) : !ready ? (
            <div className={styles.message}>Loading invoice…</div>
          ) : (
            <ScaledInvoice order={order} config={config} docRef={docRef} />
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
