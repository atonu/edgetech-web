import type { OrderDto } from '@/lib/api';
import { aggregatePackageItems } from '@/lib/packageItems';
import type { InvoiceConfig } from './config';

export interface InvoiceLine {
  key: string;
  kind: 'product' | 'package' | 'service';
  name: string;
  meta?: string;
  /** Products in a package, one per line: "Camera × 4". */
  contents?: string[];
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

export interface InvoiceData {
  invoiceNumber: string;
  orderNumber: string;
  date: Date;
  lines: InvoiceLine[];
  subtotal: number;
  discount: number;
  shipping: number;
  codCharge: number;
  taxIncluded: number;
  /** Difference between the computed lines and what the order actually charged (price changes, rounding). */
  adjustment: number;
  grandTotal: number;
}

export function formatOrderNumber(order: OrderDto) {
  return order.orderNumber
    ? (order.orderNumber.startsWith('#') ? order.orderNumber : `#${order.orderNumber}`)
    : `#ET-${String(order.id).padStart(6, '0')}`;
}

export function invoiceNumberFor(order: OrderDto, cfg: InvoiceConfig) {
  const n = cfg.numbering;
  const core = n.source === 'orderNumber' && order.orderNumber
    ? order.orderNumber.replace(/^#/, '')
    : String(order.id).padStart(n.padding, '0');
  return `${n.prefix}${core}${n.suffix}`;
}

export function formatMoney(amount: number, cfg: InvoiceConfig) {
  const c = cfg.currency;
  const negative = amount < 0;
  const fixed = Math.abs(amount).toFixed(c.decimals);
  const [int, frac] = fixed.split('.');
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, c.thousandsSeparator);
  const num = frac ? `${grouped}${c.decimalSeparator}${frac}` : grouped;
  const withSymbol = c.position === 'before' ? `${c.symbol}${num}` : `${num} ${c.symbol}`;
  return negative ? `-${withSymbol}` : withSymbol;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatDate(d: Date, cfg: InvoiceConfig) {
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  switch (cfg.dateFormat) {
    case 'YYYY-MM-DD': return `${yyyy}-${mm}-${dd}`;
    case 'DD/MM/YYYY': return `${dd}/${mm}/${yyyy}`;
    case 'MM/DD/YYYY': return `${mm}/${dd}/${yyyy}`;
    default: return `${dd} ${MONTHS[d.getMonth()]} ${yyyy}`;
  }
}

export function paymentMethodLabel(method?: string) {
  if (!method) return '—';
  const m = method.toLowerCase();
  if (m === 'cod') return 'Cash on Delivery';
  if (m === 'emi') return 'EMI';
  if (m === 'online' || m === 'sslcommerz') return 'Online Payment';
  return method.charAt(0).toUpperCase() + method.slice(1);
}

export function buildInvoice(order: OrderDto, cfg: InvoiceConfig): InvoiceData {
  const lines: InvoiceLine[] = [];

  for (const item of order.items ?? []) {
    lines.push({
      key: `p-${item.id}`,
      kind: 'product',
      name: item.productName,
      meta: cfg.show.productIds ? `Product ID: ${item.productId}` : undefined,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      lineTotal: item.unitPrice * item.quantity,
    });
  }

  let discount = 0;
  (order.packages ?? []).forEach((pkg, i) => {
    // Packages are listed at their regular price; the bundle saving shows as a discount.
    const listPrice = Math.max(pkg.regularPrice, pkg.packagePrice);
    discount += (listPrice - pkg.packagePrice) * pkg.quantity;
    lines.push({
      key: `k-${pkg.packageId}-${i}`,
      kind: 'package',
      name: `${pkg.name} (package)`,
      meta: cfg.show.packageComponents && pkg.quantity > 1 ? 'Each package has:' : undefined,
      contents: cfg.show.packageComponents
        ? aggregatePackageItems(pkg.items).map(pi => `${pi.productName} × ${pi.quantity}`)
        : undefined,
      quantity: pkg.quantity,
      unitPrice: listPrice,
      lineTotal: listPrice * pkg.quantity,
    });
  });

  if (cfg.show.services) {
    (order.services ?? []).forEach((s, i) => {
      lines.push({
        key: `s-${s.serviceId}-${i}`,
        kind: 'service',
        name: s.name,
        meta: s.isPerUnit ? 'Service (per unit)' : 'Service (fixed price)',
        quantity: s.quantity,
        unitPrice: s.unitPrice,
        lineTotal: s.unitPrice * s.quantity,
      });
    });
  }

  const subtotal = lines.reduce((sum, l) => sum + l.lineTotal, 0);
  const shipping = order.deliveryCharge ?? 0;
  const codCharge = order.codCharge ?? 0;
  const hiddenServices = cfg.show.services ? 0 : (order.services ?? []).reduce((s, x) => s + x.unitPrice * x.quantity, 0);
  const grandTotal = order.totalAmount;
  const computed = subtotal - discount + shipping + codCharge + hiddenServices;
  const adjustment = Math.round((grandTotal - computed) * 100) / 100;

  // Prices are tax-inclusive: show the tax portion contained in the taxable amount.
  const taxable = subtotal - discount + hiddenServices;
  const taxIncluded = cfg.tax.enabled && cfg.tax.ratePercent > 0
    ? (taxable * cfg.tax.ratePercent) / (100 + cfg.tax.ratePercent)
    : 0;

  return {
    invoiceNumber: invoiceNumberFor(order, cfg),
    orderNumber: formatOrderNumber(order),
    date: new Date(order.createdAt),
    lines,
    subtotal,
    discount,
    shipping,
    codCharge,
    taxIncluded,
    adjustment: Math.abs(adjustment) < 0.01 ? 0 : adjustment,
    grandTotal,
  };
}

/** A realistic order used for the admin template preview. */
export const SAMPLE_ORDER: OrderDto = {
  id: 1042,
  orderNumber: 'ET-001042',
  status: 'Verified',
  paymentStatus: 'Paid',
  totalAmount: 43652,
  codCharge: 432,
  deliveryArea: 'InsideDhaka',
  deliveryCharge: 70,
  customer: { fullName: 'Rahim Uddin', email: 'rahim@example.com', phone: '01700-000000' },
  shippingAddress: {
    fullName: 'Rahim Uddin',
    phone: '01700-000000',
    address: 'House 12, Road 5, Block C',
    city: 'Dhaka',
    state: 'Dhaka',
    postalCode: '1216',
    country: 'Bangladesh',
  },
  notes: 'Please call before delivery.',
  paymentMethod: 'cod',
  createdAt: '2026-12-01T10:30:00Z',
  items: [
    { id: 1, productId: 11, productName: 'Hikvision 2MP Dome Camera', unitPrice: 2800, quantity: 3 },
    { id: 2, productId: 12, productName: 'Dahua 4CH DVR', unitPrice: 4250, quantity: 1 },
  ],
  packages: [
    {
      packageId: 3,
      name: 'Home Security Kit',
      regularPrice: 32000,
      packagePrice: 29500,
      quantity: 1,
      items: [
        { productId: 11, productName: 'Hikvision 2MP Dome Camera', quantity: 4, unitPrice: 2800 },
        { productId: 14, productName: '1TB Surveillance HDD', quantity: 1, unitPrice: 5200 },
      ],
    },
  ],
  services: [{ serviceId: 1, name: 'Installation', unitPrice: 1000, quantity: 1, isPerUnit: false }],
};
