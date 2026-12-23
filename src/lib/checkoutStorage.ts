import type { DeliveryArea, OrderAccess } from './api';
import { trackMetaPurchase, trackPurchase } from './gtm';

// Everything here lives in the buyer's own browser. Storage can be blocked or full, so every call is guarded.
function read<T>(store: () => Storage, key: string): T | null {
  try {
    const raw = store().getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}
function write(store: () => Storage, key: string, value: unknown) {
  try {
    if (value === null) store().removeItem(key);
    else store().setItem(key, JSON.stringify(value));
  } catch {}
}
const local = () => localStorage;
const session = () => sessionStorage;

/** Contact and address from the last checkout, to fill the form next time. */
export interface SavedDetails {
  phone: string;
  fullName: string;
  address: string;
  district: string;
  deliveryArea: DeliveryArea | null;
}
export const loadDetails = () => read<SavedDetails>(local, 'et_checkout');
export const saveDetails = (details: SavedDetails | null) => write(local, 'et_checkout', details);

/** Random id under which this browser's unfinished checkout is saved on the server. */
export const loadLeadId = () => read<string>(local, 'et_lead');
export function leadId(): string | null {
  const existing = loadLeadId();
  if (existing) return existing;
  const id = globalThis.crypto?.randomUUID?.() ?? null; // missing on plain http
  if (id) write(local, 'et_lead', id);
  return id;
}
export const forgetLead = () => write(local, 'et_lead', null);

/** Lets this tab open the invoice of the order it placed, and pay for it again. */
export const saveOrderAccess = (access: OrderAccess) => write(session, 'et_invoice_access', access);
export function loadOrderAccess(orderNumber: string | null): OrderAccess | null {
  const access = read<OrderAccess>(session, 'et_invoice_access');
  const plain = (n?: string | null) => n?.replace(/^#/, '');
  return access?.token && orderNumber && plain(access.orderNumber) === plain(orderNumber) ? access : null;
}

/** The purchase to report once an online payment is confirmed. */
export interface PendingPurchase {
  purchase: Parameters<typeof trackPurchase>[0];
  reviewItems: { productId: number; name: string; image: string }[];
}
export const loadPendingPurchase = () => read<PendingPurchase>(session, 'et_pending_purchase');
export const savePendingPurchase = (pending: PendingPurchase | null) => write(session, 'et_pending_purchase', pending);

/** Reports a finished purchase and keeps its items for the review window. The Meta pixel is sent for cash orders only. */
export function finishPurchase({ purchase, reviewItems }: PendingPurchase, cashOrderId?: number) {
  savePendingPurchase(null);
  trackPurchase(purchase);
  if (cashOrderId) trackMetaPurchase({ orderId: cashOrderId, items: purchase.items, value: purchase.value });
  if (reviewItems.length > 0) write(session, 'et_last_order_items', reviewItems);
}
