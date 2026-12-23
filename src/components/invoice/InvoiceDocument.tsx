'use client';

import { forwardRef, type CSSProperties } from 'react';
import type { OrderDto } from '@/lib/api';
import { PAPER_MM, type InvoiceConfig } from '@/lib/invoice/config';
import { buildInvoice, formatDate, formatMoney, paymentMethodLabel } from '@/lib/invoice/compute';
import styles from './InvoiceDocument.module.css';

/** CSS pixels per millimetre at 96dpi. */
export const PX_PER_MM = 96 / 25.4;

const FONTS: Record<InvoiceConfig['fontFamily'], string> = {
  sans: "'Inter', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
  serif: "Georgia, 'Times New Roman', serif",
  mono: "'Cascadia Mono', Consolas, 'Courier New', monospace",
};

export function invoicePageWidthPx(cfg: InvoiceConfig) {
  return Math.round(PAPER_MM[cfg.paperSize].w * PX_PER_MM);
}

/**
 * The printable invoice, laid out at the paper's real width so the PDF/PNG
 * exports match what is shown. Shared by checkout, My Account, Admin and the template preview.
 */
const InvoiceDocument = forwardRef<HTMLDivElement, { order: OrderDto; config: InvoiceConfig }>(function InvoiceDocument(
  { order, config: cfg },
  ref,
) {
  const inv = buildInvoice(order, cfg);
  const money = (n: number) => formatMoney(n, cfg);
  const show = cfg.show;
  const isEmi = order.isEmi || order.paymentMethod?.toLowerCase() === 'emi';
  const addr = order.shippingAddress;
  const pageMm = PAPER_MM[cfg.paperSize];

  const vars = {
    '--inv-primary': cfg.colors.primary,
    '--inv-accent': cfg.colors.accent,
    '--inv-text': cfg.colors.text,
    '--inv-muted': cfg.colors.muted,
    '--inv-border': cfg.colors.border,
    '--inv-head-bg': cfg.colors.headerBackground,
    width: invoicePageWidthPx(cfg),
    minHeight: Math.round(pageMm.h * PX_PER_MM),
    fontFamily: FONTS[cfg.fontFamily],
  } as CSSProperties;

  const note = [order.notes, cfg.defaultNote].filter(Boolean);
  const storeContact = [cfg.store.phone, cfg.store.email, cfg.store.website].filter(Boolean).join('  ·  ');

  return (
    <div ref={ref} className={`${styles.page} ${styles[cfg.template]} ${cfg.paperSize === 'A5' ? styles.small : ''}`} style={vars}>
      <header className={styles.header}>
        <div className={styles.brand}>
          {show.logo && cfg.store.logoUrl && (
            // eslint-disable-next-line @next/next/no-img-element -- must be a plain <img> so the PNG/PDF capture can inline it
            <img src={cfg.store.logoUrl} alt="" className={styles.logo} crossOrigin="anonymous" />
          )}
          <div>
            <div className={styles.storeName}>{cfg.store.name}</div>
            {show.storeAddress && cfg.store.address && <div className={styles.storeLine}>{cfg.store.address}</div>}
            {show.storeContact && storeContact && <div className={styles.storeLine}>{storeContact}</div>}
            {show.tradeLicense && cfg.store.tradeLicense && <div className={styles.storeLine}>Trade License: {cfg.store.tradeLicense}</div>}
            {show.taxId && cfg.store.taxId && <div className={styles.storeLine}>Tax ID: {cfg.store.taxId}</div>}
          </div>
        </div>
        <div className={styles.titleBlock}>
          <div className={styles.title}>{cfg.title}</div>
          <table className={styles.metaTable}>
            <tbody>
              <tr><th>Invoice No.</th><td>{inv.invoiceNumber}</td></tr>
              <tr><th>Order No.</th><td>{inv.orderNumber}</td></tr>
              <tr><th>Order Date</th><td>{formatDate(inv.date, cfg)}</td></tr>
              {show.orderStatus && <tr><th>Order Status</th><td>{order.status}</td></tr>}
            </tbody>
          </table>
        </div>
      </header>

      {(show.billing || show.shipping) && (
        <section className={styles.parties}>
          {show.billing && (
            <div className={styles.party}>
              <div className={styles.partyLabel}>{cfg.labels.billTo}</div>
              <div className={styles.partyName}>{order.customer?.fullName || addr?.fullName || '—'}</div>
              {order.customer?.email && <div>{order.customer.email}</div>}
              {(order.customer?.phone || addr?.phone) && <div>{order.customer?.phone || addr?.phone}</div>}
            </div>
          )}
          {show.shipping && (
            <div className={styles.party}>
              <div className={styles.partyLabel}>{cfg.labels.shipTo}</div>
              <div className={styles.partyName}>{addr?.fullName || '—'}</div>
              {addr?.address && <div>{addr.address}</div>}
              <div>{[addr?.city, addr?.state, addr?.postalCode].filter(Boolean).join(', ')}</div>
              {addr?.country && <div>{addr.country}</div>}
              {addr?.phone && <div>{addr.phone}</div>}
            </div>
          )}
        </section>
      )}

      <table className={styles.lines}>
        <thead>
          <tr>
            <th className={styles.idx}>#</th>
            <th>Description</th>
            <th className={styles.num}>Qty</th>
            <th className={styles.num}>Unit Price</th>
            <th className={styles.num}>Line Total</th>
          </tr>
        </thead>
        <tbody>
          {inv.lines.length === 0 ? (
            <tr><td colSpan={5} className={styles.empty}>No line items recorded.</td></tr>
          ) : inv.lines.map((l, i) => (
            <tr key={l.key}>
              <td className={styles.idx}>{i + 1}</td>
              <td>
                <div className={styles.lineName}>{l.name}</div>
                {l.meta && <div className={styles.lineMeta}>{l.meta}</div>}
                {l.contents?.map(text => <div key={text} className={styles.lineMeta}>{text}</div>)}
              </td>
              <td className={styles.num}>{l.quantity}</td>
              <td className={styles.num}>{money(l.unitPrice)}</td>
              <td className={`${styles.num} ${styles.strong}`}>{money(l.lineTotal)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <section className={styles.bottom}>
        <div className={styles.payment}>
          {(show.paymentMethod || show.paymentStatus) && (
            <div className={styles.box}>
              <div className={styles.boxTitle}>Payment</div>
              {show.paymentMethod && <div className={styles.kv}><span>Method</span><strong>{paymentMethodLabel(order.paymentMethod)}</strong></div>}
              {show.paymentStatus && <div className={styles.kv}><span>Status</span><strong>{order.paymentStatus ?? 'Pending'}</strong></div>}
              {show.emiDetails && isEmi && (
                <>
                  {order.emiBank && <div className={styles.kv}><span>EMI bank</span><strong>{order.emiBank}</strong></div>}
                  <div className={styles.kv}><span>Tenure</span><strong>{order.emiTenureMonths ?? 12} months</strong></div>
                  {order.emiMonthlyAmount != null && <div className={styles.kv}><span>Monthly</span><strong>{money(order.emiMonthlyAmount)}</strong></div>}
                  <div className={styles.kv}><span>Installments paid</span><strong>{order.emiCompletedMonths ?? 0} of {order.emiTenureMonths ?? 12}</strong></div>
                </>
              )}
            </div>
          )}
          {show.customerNotes && note.length > 0 && (
            <div className={styles.box}>
              <div className={styles.boxTitle}>{cfg.labels.notes}</div>
              {note.map((n, i) => <div key={i} className={styles.noteText}>{n}</div>)}
            </div>
          )}
        </div>

        <table className={styles.totals}>
          <tbody>
            <tr><th>{cfg.labels.subtotal}</th><td>{money(inv.subtotal)}</td></tr>
            {show.discounts && inv.discount > 0 && <tr><th>{cfg.labels.discount}</th><td>-{money(inv.discount)}</td></tr>}
            {show.shippingLine && <tr><th>{cfg.labels.shipping}</th><td>{inv.shipping > 0 ? money(inv.shipping) : 'Confirmed by phone'}</td></tr>}
            {show.codCharge && inv.codCharge > 0 && <tr><th>{cfg.labels.codCharge}</th><td>{money(inv.codCharge)}</td></tr>}
            {inv.adjustment !== 0 && <tr><th>Adjustment</th><td>{money(inv.adjustment)}</td></tr>}
            <tr className={styles.grand}><th>{cfg.labels.grandTotal}</th><td>{money(inv.grandTotal)}</td></tr>
            {show.tax && cfg.tax.enabled && cfg.tax.ratePercent > 0 && (
              <tr className={styles.taxRow}><th>Incl. {cfg.tax.label} ({cfg.tax.ratePercent}%)</th><td>{money(inv.taxIncluded)}</td></tr>
            )}
          </tbody>
        </table>
      </section>

      {(show.terms && cfg.terms) || (show.footer && cfg.footerText) ? (
        <footer className={styles.footer}>
          {show.terms && cfg.terms && <div className={styles.terms}>{cfg.terms}</div>}
          {show.footer && cfg.footerText && <div className={styles.footerText}>{cfg.footerText}</div>}
        </footer>
      ) : null}
    </div>
  );
});

export default InvoiceDocument;
