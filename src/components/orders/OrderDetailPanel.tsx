'use client';

import { useTr } from '@/i18n/LocaleProvider';
import { Package } from 'lucide-react';
import type { OrderDto } from '@/lib/api';
import { aggregatePackageItems } from '@/lib/packageItems';
import styles from './OrderDetailPanel.module.css';

/**
 * Full order details: ordered products, packages, services, customer,
 * delivery, payment and notes. Shared by Admin > Orders and My Account > Orders.
 * showAdminNote shows the internal admin note (admin only).
 * showSide shows the customer, delivery, payment and notes cards (My Account shows products only).
 */
/** "Cash on Delivery", "bKash", "Card" or "EMI". */
export function paymentMethodName(method: string | null | undefined) {
  const names: Record<string, string> = { cod: 'Cash on Delivery', bkash: 'bKash', card: 'Card', emi: 'EMI' };
  return method ? names[method.toLowerCase()] ?? method : '—';
}

export default function OrderDetailPanel({ order, showAdminNote = true, showSide = true }: { order: OrderDto; showAdminNote?: boolean; showSide?: boolean }) {
  const tr = useTr();
  const isEmi = order.isEmi || order.paymentMethod?.toLowerCase() === 'emi';
  const tenure = order.emiTenureMonths ?? 12;
  const createdDate = order.createdAt ? new Date(order.createdAt) : null;

  const lineItems = order.items ?? [];
  const orderPackages = order.packages ?? [];
  // Packages are listed as rows of the products table, so counts and the subtotal include them.
  const rowCount = lineItems.length + orderPackages.length;
  const unitCount = lineItems.reduce((sum, i) => sum + i.quantity, 0) + orderPackages.reduce((sum, p) => sum + p.quantity, 0);
  const productsSubtotal = lineItems.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
  const packagesSubtotal = orderPackages.reduce((sum, p) => sum + p.packagePrice * p.quantity, 0);
  const itemsSubtotal = productsSubtotal + packagesSubtotal;
  const orderServices = order.services ?? [];
  const servicesSubtotal = orderServices.reduce((sum, service) => sum + service.unitPrice * service.quantity, 0);

  return (
      <div className={`${styles.detailPanel} ${showSide ? '' : styles.detailPanelSingle}`}>
        {/* Ordered products */}
        <div className={styles.detailMain}>
          <div className={styles.detailHeading}>
            {tr('Products')}
            <span className={styles.detailCount}>
              {tr('{items} items · {units} units', { items: rowCount, units: unitCount })}
            </span>
          </div>

          {rowCount === 0 ? (
            <div className={styles.detailEmpty}>{tr('No line items were recorded for this order.')}</div>
          ) : (
            <table className={styles.itemsTable}>
              <thead>
                <tr>
                  <th>{tr('Product')}</th>
                  <th className={styles.numCol}>{tr('Unit price')}</th>
                  <th className={styles.numCol}>{tr('Quantity')}</th>
                  <th className={styles.numCol}>{tr('Total')}</th>
                </tr>
              </thead>
              <tbody>
                {lineItems.map(item => (
                  <tr key={item.id}>
                    <td>
                      <div className={styles.itemCell}>
                        {item.imageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element -- tiny admin table thumbnail, not worth next/image config here
                          <img src={item.imageUrl} alt="" className={styles.itemThumb} />
                        ) : (
                          <div className={styles.itemThumbPlaceholder}><Package size={15} /></div>
                        )}
                        <div>
                          <div className={styles.itemName}>{item.productName}</div>
                          <div className={styles.itemMeta}>Product ID: {item.productId}</div>
                        </div>
                      </div>
                    </td>
                    <td className={styles.numCol}>৳{item.unitPrice.toLocaleString()}</td>
                    <td className={styles.numCol}>×{item.quantity}</td>
                    <td className={`${styles.numCol} ${styles.lineTotal}`}>
                      ৳{(item.unitPrice * item.quantity).toLocaleString()}
                    </td>
                  </tr>
                ))}
                {orderPackages.map((pkg, pi) => (
                  <tr key={`op-${pi}`}>
                    <td>
                      <div className={styles.itemCell}>
                        <div className={styles.itemThumbPlaceholder}><Package size={15} /></div>
                        <div>
                          <div className={styles.itemName}>{pkg.name}</div>
                          {pkg.quantity > 1 && <div className={styles.itemMeta}>{tr('Each package has:')}</div>}
                          <ul className={styles.packageContents}>
                            {aggregatePackageItems(pkg.items).map(i => <li key={i.productId}>{i.productName} × {i.quantity}</li>)}
                          </ul>
                        </div>
                      </div>
                    </td>
                    <td className={styles.numCol}>৳{pkg.packagePrice.toLocaleString()}</td>
                    <td className={styles.numCol}>×{pkg.quantity}</td>
                    <td className={`${styles.numCol} ${styles.lineTotal}`}>
                      ৳{(pkg.packagePrice * pkg.quantity).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={3} className={styles.numCol}>{tr('Subtotal')}</td>
                  <td className={styles.numCol}>৳{itemsSubtotal.toLocaleString()}</td>
                </tr>
                {(order.deliveryCharge ?? 0) > 0 && (
                  <tr>
                    <td colSpan={3} className={styles.numCol}>{tr('Delivery charge')}</td>
                    <td className={styles.numCol}>৳{order.deliveryCharge!.toLocaleString()}</td>
                  </tr>
                )}
                {(order.codCharge ?? 0) > 0 && (
                  <tr>
                    <td colSpan={3} className={styles.numCol}>{tr('Cash on delivery charge (1%)')}</td>
                    <td className={styles.numCol}>৳{order.codCharge!.toLocaleString()}</td>
                  </tr>
                )}
                <tr className={styles.grandTotalRow}>
                  <td colSpan={3} className={styles.numCol}>{tr('Order total')}</td>
                  <td className={styles.numCol}>৳{order.totalAmount.toLocaleString()}</td>
                </tr>
              </tfoot>
            </table>
          )}

          {orderServices.length > 0 && (
            <div style={{ marginTop: rowCount > 0 ? 20 : 0 }}>
              <div className={styles.detailHeading}>
                {tr('Services')}
                <span className={styles.detailCount}>{orderServices.length} service{orderServices.length === 1 ? '' : 's'}</span>
              </div>
              {orderServices.map((service, index) => (
                <div key={`os-${service.serviceId}-${index}`} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '10px 0', borderBottom: '1px solid var(--color-glass-border)' }}>
                  <div>
                    <strong>{service.name}</strong>
                    <div className={styles.itemMeta}>{service.isPerUnit ? `${service.quantity} unit${service.quantity === 1 ? '' : 's'} × ৳${service.unitPrice.toLocaleString()}` : 'Fixed price'}</div>
                  </div>
                  <span className={styles.lineTotal}>৳{(service.unitPrice * service.quantity).toLocaleString()}</span>
                </div>
              ))}
            </div>
          )}

          {(rowCount > 0 || orderServices.length > 0)
            && Math.round(itemsSubtotal + servicesSubtotal + (order.codCharge ?? 0) + (order.deliveryCharge ?? 0)) !== Math.round(order.totalAmount) && (
            <div className={styles.detailWarn}>
              Order line subtotal does not match the recorded order total. A price may have
              changed after this order was placed.
            </div>
          )}
          {/* My Account has no payment card, so the method is shown here. */}
          {!showSide && (
            <div className={styles.detailKv} style={{ marginTop: 16 }}>
              <span>{tr('Payment method')}</span>
              <strong>{tr(paymentMethodName(order.paymentMethod))}</strong>
            </div>
          )}
        </div>

        {/* Everything else about the order */}
        {showSide && (
        <aside className={styles.detailSide}>
          <div className={styles.detailCard}>
            <div className={styles.detailCardTitle}>Customer</div>
            <div className={styles.detailKv}><span>Name</span><strong>{order.customer?.fullName || order.shippingAddress?.fullName || '—'}</strong></div>
            <div className={styles.detailKv}><span>Email</span><strong>{order.customer?.email || '—'}</strong></div>
            <div className={styles.detailKv}><span>Phone</span><strong>{order.customer?.phone || order.shippingAddress?.phone || '—'}</strong></div>
          </div>

          <div className={styles.detailCard}>
            <div className={styles.detailCardTitle}>Delivery Address</div>
            <div className={styles.detailAddress}>
              <div><strong>{order.shippingAddress?.fullName || '—'}</strong></div>
              <div>{order.shippingAddress?.address || '—'}</div>
              <div>
                {[order.shippingAddress?.city, order.shippingAddress?.state, order.shippingAddress?.postalCode]
                  .filter(Boolean).join(', ') || '—'}
              </div>
              <div>{order.shippingAddress?.country}</div>
            </div>
            <div className={styles.detailKv} style={{ marginTop: 6 }}>
              <span>Est. delivery</span>
              <strong>
                {(order.deliveryArea ? order.deliveryArea === 'InsideDhaka' : order.shippingAddress?.city?.toLowerCase().includes('dhaka'))
                  ? 'Inside Dhaka — 3 days'
                  : 'Outside Dhaka — 7 days'}
              </strong>
            </div>
          </div>

          <div className={styles.detailCard}>
            <div className={styles.detailCardTitle}>Payment</div>
            <div className={styles.detailKv}><span>Method</span><strong>{order.paymentMethod ? order.paymentMethod.toUpperCase() : '—'}</strong></div>
            {(order.codCharge ?? 0) > 0 && (
              <div className={styles.detailKv}><span>COD charge (1%)</span><strong>৳{order.codCharge!.toLocaleString()}</strong></div>
            )}
            <div className={styles.detailKv}><span>Status</span><strong>{order.status}</strong></div>
            {isEmi ? (
              <>
                <div className={styles.detailKv}><span>EMI bank</span><strong>{order.emiBank || '—'}</strong></div>
                <div className={styles.detailKv}><span>Tenure</span><strong>{order.emiTenureMonths ?? tenure} months</strong></div>
                <div className={styles.detailKv}><span>Monthly</span><strong>৳{(order.emiMonthlyAmount ?? 0).toLocaleString()}</strong></div>
                <div className={styles.detailKv}><span>Installments paid</span><strong>{order.emiCompletedMonths ?? 0} of {order.emiTenureMonths ?? tenure}</strong></div>
                <div className={styles.detailKv}>
                  <span>Outstanding</span>
                  <strong>
                    ৳{Math.max(0, ((order.emiTenureMonths ?? tenure) - (order.emiCompletedMonths ?? 0)) * (order.emiMonthlyAmount ?? 0)).toLocaleString()}
                  </strong>
                </div>
              </>
            ) : (
              <div className={styles.detailKv}><span>Plan</span><strong>Full payment</strong></div>
            )}
          </div>

          <div className={styles.detailCard}>
            <div className={styles.detailCardTitle}>Notes</div>
            <div className={styles.detailKv} style={{ display: 'block' }}>
              <span style={{ display: 'block', marginBottom: 2 }}>Customer note</span>
              <div className={styles.detailNoteText}>{order.notes || 'None provided.'}</div>
            </div>
            {showAdminNote && (
              <div className={styles.detailKv} style={{ display: 'block', marginTop: 8 }}>
                <span style={{ display: 'block', marginBottom: 2 }}>Saved admin note</span>
                <div className={styles.detailNoteText}>{order.adminNotes || 'None saved yet.'}</div>
              </div>
            )}
            {createdDate && (
              <div className={styles.detailKv} style={{ marginTop: 8 }}>
                <span>Placed</span>
                <strong>{createdDate.toLocaleString()}</strong>
              </div>
            )}
          </div>
        </aside>
        )}
      </div>
  );
}
