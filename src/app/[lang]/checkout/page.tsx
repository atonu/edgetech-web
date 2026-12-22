'use client';
import { Suspense, useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from '@/i18n/navigation';
import Link from '@/i18n/Link';
import Image from 'next/image';
import { CreditCard, Truck, MapPin, ChevronRight, ShieldCheck, Check, Zap, Package } from 'lucide-react';
import { motion } from 'framer-motion';
import { useCartStore } from '@/store/useCartStore';
import { useAuthStore } from '@/store/useAuthStore';
import { ordersApi, servicesApi, ServiceItemDto } from '@/lib/api';
import { adIdentifiers } from '@/lib/adIdentifiers';
import { getImageUrl } from '@/lib/imageUrl';
import { Spinner } from '@/components/ui/Spinner';
import {
  itemFromCartItem,
  trackAddPaymentInfo,
  trackAddShippingInfo,
  trackBeginCheckout,
  trackCheckoutError,
  trackMetaPurchase,
  trackPurchase,
} from '@/lib/gtm';
import toast from 'react-hot-toast';
import styles from './checkout.module.css';

// Each checkout step gets its own URL so it is countable as a page in GTM/GA4.
const STEPS = ['shipping', 'review', 'payment'] as const;
type Step = (typeof STEPS)[number];
const STEP_LABELS: Record<Step, string> = { shipping: 'Shipping', review: 'Review', payment: 'Payment' };

function CheckoutContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { items, packages, total, count, clearCart } = useCartStore();
  const { user } = useAuthStore();

  const stepParam = searchParams.get('step') as Step | null;
  const requestedStep: Step = stepParam && STEPS.includes(stepParam) ? stepParam : 'shipping';
  const serviceIdParam = searchParams.get('serviceId');
  const requestedUnits = Number(searchParams.get('units')) || 1;
  const serviceId = serviceIdParam ? Number(serviceIdParam) : null;
  const validServiceId = serviceId !== null && Number.isInteger(serviceId) && serviceId > 0
    ? serviceId
    : null;

  const [loadedService, setLoadedService] = useState<{ requestedId: string; service: ServiceItemDto | null } | null>(null);
  const [serviceUnits, setServiceUnits] = useState(Math.max(1, Math.min(10000, requestedUnits)));
  const service = loadedService?.requestedId === serviceIdParam ? loadedService.service : null;
  const serviceLoading = Boolean(validServiceId && loadedService?.requestedId !== serviceIdParam);
  const [isPlacing, setIsPlacing] = useState(false);
  const [agreedToTerms, setAgreedToTerms] = useState(false); // MANDATORY unchecked by default
  const [emiTenure, setEmiTenure] = useState(12);
  const [emiBank, setEmiBank] = useState('City Bank');
  const goToStep = (next: Step, replace = false) => {
    const params = new URLSearchParams();
    if (next !== 'shipping') params.set('step', next);
    if (serviceIdParam) {
      params.set('serviceId', serviceIdParam);
      params.set('units', String(service?.isPerUnit ? serviceUnits : 1));
    }
    const query = params.toString();
    const url = query ? `/checkout?${query}` : '/checkout';
    // Scrolls to the top, so phones start each step at its heading.
    if (replace) router.replace(url); else router.push(url);
  };

  const [form, setForm] = useState({
    fullName: user ? `${user.firstName} ${user.lastName}` : '',
    email: user?.email || '',
    phone: '',
    address: '',
    city: '',
    state: '',
    postalCode: '',
    country: 'Bangladesh',
    notes: '',
    paymentMethod: 'cod',
  });
  // The form lives only in memory: a reload or a shared ?step= link without an address goes back to Shipping.
  const shippingDone = Boolean(form.fullName && form.phone && form.address && form.city);
  const step: Step = shippingDone ? requestedStep : 'shipping';
  const stepIndex = STEPS.indexOf(step) + 1;
  // Also move the URL back to Shipping, so filling the form doesn't jump ahead before Continue is pressed.
  useEffect(() => {
    if (requestedStep !== 'shipping' && !shippingDone) goToStep('shipping', true);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only re-check when the requested step changes
  }, [requestedStep]);

  const updateField = (field: string, value: string) => {
    setForm(prev => ({ ...prev, [field]: value }));
  };

  const isEmi = form.paymentMethod === 'emi';
  const serviceTotal = service ? service.price * (service.isPerUnit ? serviceUnits : 1) : 0;
  const subtotal = total() + serviceTotal;
  // Must match OrdersController.CodChargeFor: 1% of the goods total, whole taka.
  const codCharge = form.paymentMethod === 'cod' ? Math.round(subtotal / 100) : 0;
  const totalAmount = subtotal + codCharge;
  const emiMonthlyAmount = isEmi && emiTenure > 0 ? Math.round(totalAmount / emiTenure) : 0;

  useEffect(() => {
    if (!serviceIdParam || validServiceId === null) return;

    let active = true;
    servicesApi.getAll()
      .then(res => {
        if (!active) return;
        const found = res.data.find(item => item.id === validServiceId);
        setLoadedService({ requestedId: serviceIdParam, service: found ?? null });
        if (found) {
          setServiceUnits(found.isPerUnit ? Math.max(1, Math.min(10000, requestedUnits)) : 1);
        }
      })
      .catch(() => {
        if (active) setLoadedService({ requestedId: serviceIdParam, service: null });
      });

    return () => { active = false; };
  }, [serviceIdParam, requestedUnits, validServiceId]);

  // Funnel events fire at most once per visit, so a Back-button hop can't inflate the counts.
  const fired = useRef<Set<string>>(new Set());
  const fireOnce = (key: string, fn: () => void) => {
    if (fired.current.has(key)) return;
    fired.current.add(key);
    fn();
  };

  useEffect(() => {
    if (items.length === 0) return;
    const ga4Items = items.map(i => itemFromCartItem(i));
    fireOnce('begin_checkout', () => trackBeginCheckout(ga4Items));
    if (step === 'review') fireOnce('add_shipping_info', () => trackAddShippingInfo(ga4Items, form.city));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, items.length]);

  const handlePlaceOrder = async () => {
    if (!form.fullName || !form.phone || !form.address || !form.city) {
      toast.error('Please complete required shipping details.');
      trackCheckoutError('missing_shipping_details');
      return;
    }

    if (!agreedToTerms) {
      toast.error('You must agree to the Terms & Conditions, Privacy Policy, and Return Policy to place an order.');
      trackCheckoutError('terms_not_agreed');
      return;
    }

    // Snapshot before clearCart() wipes it.
    const purchasedItems = items.map(i => itemFromCartItem(i));
    const purchaseValue = totalAmount;
    const identifiers = adIdentifiers();
    fireOnce('add_payment_info', () => trackAddPaymentInfo(purchasedItems, form.paymentMethod));

    let redirecting = false;
    try {
      setIsPlacing(true);
      const res = await ordersApi.place({
        shippingAddress: {
          fullName: form.fullName,
          phone: form.phone,
          address: form.address,
          city: form.city,
          state: form.state,
          postalCode: form.postalCode,
          country: form.country,
        },
        notes: form.notes,
        paymentMethod: form.paymentMethod,
        isEmi: isEmi,
        emiTenureMonths: isEmi ? emiTenure : undefined,
        emiBank: isEmi ? emiBank : undefined,
        customer: {
          fullName: form.fullName,
          email: form.email,
          phone: form.phone,
        },
        items: items.map(item => ({
          productId: item.productId,
          quantity: item.quantity,
        })),
        ...identifiers,
        packages: packages.map(pkg => ({
          packageId: pkg.packageId,
          quantity: pkg.quantity,
        })),
        services: service ? [{ serviceId: service.id, quantity: service.isPerUnit ? serviceUnits : 1 }] : [],
      });

      const orderNumber = res.data?.orderNumber;
      // Lets the confirmation page open this order's invoice, guest checkouts included.
      if (orderNumber && res.data?.invoiceToken) {
        try {
          sessionStorage.setItem('et_invoice_access', JSON.stringify({ orderNumber, token: res.data.invoiceToken }));
        } catch {}
      }
      const purchase = {
        transactionId: orderNumber || `ET-${res.data?.orderId}`,
        items: purchasedItems,
        value: purchaseValue,
        paymentMethod: form.paymentMethod,
        isEmi,
        emiTenureMonths: emiTenure,
        emiBank,
        city: form.city,
      };
      const reviewItems = items.map(i => ({
        productId: i.productId,
        name: i.productName,
        image: i.imageUrl || '',
      }));

      // Online payment: hand off to SSLCommerz. Cart and purchase tracking wait until the
      // API has validated the payment and redirected back to /checkout/success?paid=1.
      if (res.data?.gatewayUrl) {
        try {
          sessionStorage.setItem('et_pending_purchase', JSON.stringify({ purchase, reviewItems }));
        } catch {}
        redirecting = true; // keep the button disabled while the browser leaves
        window.location.href = res.data.gatewayUrl;
        return;
      }

      trackPurchase(purchase);
      if (form.paymentMethod.toLowerCase() === 'cod' && res.data?.orderId) {
        trackMetaPurchase({
          orderId: res.data.orderId,
          items: purchasedItems,
          value: purchaseValue,
        });
      }

      if (reviewItems.length > 0) {
        try {
          sessionStorage.setItem('et_last_order_items', JSON.stringify(reviewItems));
        } catch {}
      }

      clearCart();
      toast.success('Order placed successfully!');
      router.push(orderNumber ? `/checkout/success?orderNumber=${encodeURIComponent(orderNumber)}` : '/checkout/success');
    } catch (err) {
      const message = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      toast.error(message || 'Unable to place order. Please try again.');
      trackCheckoutError('order_api_failed');
    } finally {
      if (!redirecting) setIsPlacing(false);
    }
  };

  if (serviceLoading) {
    return <div className={styles.checkoutPage}><div className="container"><h1 className={styles.pageTitle}>Loading service…</h1></div></div>;
  }

  if ((Boolean(serviceIdParam) && !service) || (items.length === 0 && packages.length === 0 && !service)) {
    return (
      <div className={styles.checkoutPage}>
        <div className="container">
          <div className={styles.emptyState}>
            <h2>{serviceIdParam ? 'Service unavailable' : 'No items in cart'}</h2>
            <p className="text-muted">{serviceIdParam ? 'This service may have been removed or is no longer available.' : 'Add some products before checking out.'}</p>
            <Link href={serviceIdParam ? '/services' : '/products'} className="btn btn-primary">{serviceIdParam ? 'Browse Services' : 'Browse Products'}</Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.checkoutPage}>
      <div className="container">
        <h1 className={styles.pageTitle}>Checkout</h1>

        {/* Progress Steps */}
        <div className={styles.progress}>
          {STEPS.map((s, i) => (
            <div key={s} className={`${styles.progressStep} ${stepIndex >= i + 1 ? styles.stepActive : ''} ${stepIndex > i + 1 ? styles.stepDone : ''}`}>
              <div className={styles.stepCircle}>{stepIndex > i + 1 ? <Check size={14} /> : i + 1}</div>
              <span>{STEP_LABELS[s]}</span>
              {i < 2 && <div className={styles.stepLine} />}
            </div>
          ))}
        </div>

        <div className={styles.layout}>
          {/* Form Area */}
          <div className={styles.formArea}>
            {step === 'shipping' && (
              <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className={styles.formCard}>
                <h3><MapPin size={18} /> Shipping Address</h3>
                <div className={styles.formGrid}>
                  <div className={styles.formGroup}>
                    <label>Full Name *</label>
                    <input className="input" value={form.fullName} onChange={e => updateField('fullName', e.target.value)} placeholder="Enter your full name" />
                  </div>
                  <div className={styles.formGroup}>
                    <label>Email</label>
                    <input className="input" type="email" value={form.email} onChange={e => updateField('email', e.target.value)} placeholder="your@email.com" />
                  </div>
                  <div className={styles.formGroup}>
                    <label>Phone *</label>
                    <input className="input" value={form.phone} onChange={e => updateField('phone', e.target.value)} placeholder="+880 1XXXXXXXXX" />
                  </div>
                  <div className={`${styles.formGroup} ${styles.fullWidth}`}>
                    <label>Address *</label>
                    <input className="input" value={form.address} onChange={e => updateField('address', e.target.value)} placeholder="Street address, apartment, suite, etc." />
                  </div>
                  <div className={styles.formGroup}>
                    <label>City *</label>
                    <input className="input" value={form.city} onChange={e => updateField('city', e.target.value)} placeholder="Dhaka" />
                  </div>
                  <div className={styles.formGroup}>
                    <label>State / Division</label>
                    <input className="input" value={form.state} onChange={e => updateField('state', e.target.value)} placeholder="Dhaka Division" />
                  </div>
                  <div className={styles.formGroup}>
                    <label>Postal Code</label>
                    <input className="input" value={form.postalCode} onChange={e => updateField('postalCode', e.target.value)} placeholder="1200" />
                  </div>
                  <div className={styles.formGroup}>
                    <label>Country</label>
                    <input className="input" value={form.country} disabled />
                  </div>
                  <div className={`${styles.formGroup} ${styles.fullWidth}`}>
                    <label>Notes (optional)</label>
                    <textarea className="input" value={form.notes} onChange={e => updateField('notes', e.target.value)} rows={3} placeholder="Any special delivery instructions..." />
                  </div>
                </div>
                <div className={styles.stepBtns}>
                  <button className="btn btn-primary btn-lg"
                    onClick={() => goToStep('review')} disabled={!form.fullName || !form.phone || !form.address || !form.city}>
                    Continue to Review <ChevronRight size={18} />
                  </button>
                </div>
              </motion.div>
            )}

            {step === 'review' && (
              <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className={styles.formCard}>
                <h3><Truck size={18} /> Order Review</h3>
                <div className={styles.reviewSection}>
                  <h4>Shipping To:</h4>
                  <p>{form.fullName}<br />{form.address}<br />{[form.city, [form.state, form.postalCode].filter(Boolean).join(' ')].filter(Boolean).join(', ')}<br />{form.phone}</p>
                </div>
                {packages.length > 0 && (
                  <div className={styles.reviewSection}>
                    <h4>Packages ({packages.length}):</h4>
                    {packages.map(pkg => (
                      <div key={`review-pkg-${pkg.packageId}`} className={styles.reviewItem}>
                        <div className={styles.reviewItemIcon}>
                          {pkg.imageUrl ? (
                            <Image src={getImageUrl(pkg.imageUrl)!} alt={pkg.name} fill sizes="50px" style={{ objectFit: 'cover' }} />
                          ) : (
                            <Package size={16} />
                          )}
                        </div>
                        <span className={styles.reviewItemName}>{pkg.name} <span className="text-muted" style={{ fontSize: '0.75rem' }}>({pkg.items.length} items)</span></span>
                        <span className={styles.reviewItemQty}>x{pkg.quantity}</span>
                        <span className={styles.reviewItemPrice}>৳{(pkg.packagePrice * pkg.quantity).toLocaleString()}</span>
                      </div>
                    ))}
                  </div>
                )}
                {service && (
                  <div className={styles.reviewSection}>
                    <h4>Services:</h4>
                    <div className={styles.reviewItem}>
                      <div className={styles.reviewItemIcon}>
                        {service.images[0] ? (
                          <Image src={getImageUrl(service.images[0])!} alt={service.name} fill sizes="50px" style={{ objectFit: 'cover' }} />
                        ) : <Zap size={16} />}
                      </div>
                      <span className={styles.reviewItemName}>{service.name}</span>
                      <span className={styles.reviewItemQty}>{service.isPerUnit ? `×${serviceUnits} units` : '×1'}</span>
                      <span className={styles.reviewItemPrice}>৳{serviceTotal.toLocaleString()}</span>
                    </div>
                  </div>
                )}
                <div className={styles.reviewSection}>
                  <h4>Items ({count()}):</h4>
                  {items.map(item => (
                    <div key={item.productId} className={styles.reviewItem}>
                      <div className={styles.reviewItemIcon}>
                        {item.imageUrl ? (
                          <Image src={getImageUrl(item.imageUrl)!} alt={item.productName} fill sizes="50px" style={{ objectFit: 'cover' }} />
                        ) : (
                          <Zap size={16} />
                        )}
                      </div>
                      <span className={styles.reviewItemName}>{item.productName}</span>
                      <span className={styles.reviewItemQty}>x{item.quantity}</span>
                      <span className={styles.reviewItemPrice}>৳{((item.discountPrice ?? item.price) * item.quantity).toLocaleString()}</span>
                    </div>
                  ))}
                </div>
                <div className={styles.stepBtns}>
                  <button className="btn btn-ghost" onClick={() => goToStep('shipping')}>← Back</button>
                  <button className="btn btn-primary btn-lg" onClick={() => goToStep('payment')}>
                    Continue to Payment <ChevronRight size={18} />
                  </button>
                </div>
              </motion.div>
            )}

            {step === 'payment' && (
              <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className={styles.formCard}>
                <h3><CreditCard size={18} /> Payment Method</h3>
                <div className={styles.paymentOptions}>
                  {[
                    { value: 'cod', label: 'Cash on Delivery', desc: 'Pay with cash when your package arrives' },
                    { value: 'bkash', label: 'bKash / Mobile Banking', desc: 'Instant bKash, Nagad, Rocket payment' },
                    { value: 'card', label: 'Credit / Debit Card', desc: 'Visa, Mastercard, AMEX via SSLCommerz' },
                    { value: 'emi', label: 'Equal Monthly Installment (EMI)', desc: 'Flexible 3 to 36 months zero-cost/low-cost EMI' },
                  ].map(opt => (
                    <label key={opt.value} className={`${styles.paymentOption} ${form.paymentMethod === opt.value ? styles.paymentActive : ''}`}>
                      <input type="radio" name="payment" value={opt.value}
                        checked={form.paymentMethod === opt.value} onChange={e => updateField('paymentMethod', e.target.value)} />
                      <div style={{ flex: 1 }}>
                        <strong>{opt.label}</strong>
                        <span>{opt.desc}</span>
                      </div>
                    </label>
                  ))}
                </div>

                {/* EMI Configuration */}
                {isEmi && (
                  <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className={styles.emiDetailsBox}>
                    <div style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--color-text)' }}>Configure EMI Plan</div>
                    <div className={styles.emiGrid}>
                      <div className={styles.formGroup}>
                        <label>Select Bank</label>
                        <select className="input" value={emiBank} onChange={e => setEmiBank(e.target.value)}>
                          <option value="City Bank">City Bank (Amex / Visa)</option>
                          <option value="BRAC Bank">BRAC Bank</option>
                          <option value="Eastern Bank (EBL)">Eastern Bank (EBL)</option>
                          <option value="Standard Chartered">Standard Chartered</option>
                          <option value="Mutual Trust Bank (MTB)">Mutual Trust Bank</option>
                          <option value="Dhaka Bank">Dhaka Bank</option>
                          <option value="Prime Bank">Prime Bank</option>
                          <option value="Dutch-Bangla Bank (DBBL)">Dutch-Bangla Bank</option>
                        </select>
                      </div>

                      <div className={styles.formGroup}>
                        <label>EMI Tenure (Months)</label>
                        <select className="input" value={emiTenure} onChange={e => setEmiTenure(Number(e.target.value))}>
                          <option value={3}>3 Months</option>
                          <option value={6}>6 Months</option>
                          <option value={9}>9 Months</option>
                          <option value={12}>12 Months (Recommended)</option>
                          <option value={18}>18 Months</option>
                          <option value={24}>24 Months</option>
                          <option value={36}>36 Months</option>
                        </select>
                      </div>
                    </div>

                    <div className={styles.emiCalculated}>
                      <div>
                        <div style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>Estimated Monthly Installment:</div>
                        <div className={styles.emiAmount}>৳{emiMonthlyAmount.toLocaleString()} / month</div>
                      </div>
                      <div style={{ textAlign: 'right', fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>
                        Tenure: <strong>{emiTenure} Months</strong><br />
                        Bank: <strong>{emiBank}</strong>
                      </div>
                    </div>
                  </motion.div>
                )}

                {/* Mandatory Compliance 11: Agreement Checkbox */}
                <div className={styles.agreementBox}>
                  <input
                    type="checkbox"
                    id="checkout-terms-checkbox"
                    className={styles.agreementCheckbox}
                    checked={agreedToTerms}
                    onChange={e => setAgreedToTerms(e.target.checked)}
                  />
                  <label htmlFor="checkout-terms-checkbox" className={styles.agreementLabel}>
                    I have read and agree to EdgeTechBD&apos;s{' '}
                    <Link href="/terms" target="_blank" className={styles.agreementLink}>
                      Terms & Conditions
                    </Link>
                    ,{' '}
                    <Link href="/privacy" target="_blank" className={styles.agreementLink}>
                      Privacy Policy
                    </Link>
                    , and{' '}
                    <Link href="/refund-policy" target="_blank" className={styles.agreementLink}>
                      Return & Refund Policy
                    </Link>
                    .
                  </label>
                </div>

                <div className={styles.stepBtns}>
                  <button className="btn btn-ghost" onClick={() => goToStep('review')}>← Back</button>
                  <button
                    className="btn btn-primary btn-lg"
                    onClick={handlePlaceOrder}
                    disabled={isPlacing || !agreedToTerms}
                    style={{ opacity: !agreedToTerms ? 0.6 : 1 }}
                  >
                    {isPlacing ? <><Spinner size={16} /> Placing Order...</> : `Place Order — ৳${totalAmount.toLocaleString()}`}
                  </button>
                </div>
              </motion.div>
            )}
          </div>

          {/* Order Summary Sidebar */}
          <div className={styles.sidebar}>
            <div className={styles.summaryCard}>
              <h3>Order Summary</h3>
              <div className="divider" style={{ margin: '14px 0' }} />
              <div className={styles.summaryRow}><span>Subtotal</span><span>৳{subtotal.toLocaleString()}</span></div>
              <div className={styles.summaryRow}><span>Delivery charge</span><span>Confirmed by phone</span></div>
              {codCharge > 0 && (
                <div className={styles.summaryRow}><span>Cash on delivery charge (1%)</span><span>৳{codCharge.toLocaleString()}</span></div>
              )}
              {isEmi && (
                <div className={styles.summaryRow}>
                  <span>EMI Plan</span>
                  <span style={{ color: 'var(--color-primary)', fontWeight: 600 }}>৳{emiMonthlyAmount.toLocaleString()}/mo ({emiTenure}m)</span>
                </div>
              )}
              <div className="divider" style={{ margin: '14px 0' }} />
              <div className={`${styles.summaryRow} ${styles.totalRow}`}><span>Total before delivery</span><span>৳{totalAmount.toLocaleString()}</span></div>

              {/* Delivery Timeline Card */}
              <div className={styles.deliveryTimelineCard}>
                <div><strong>Standard Delivery Timeline:</strong></div>
                <div>• Inside Dhaka: <strong>5 working days</strong></div>
                <div>• Outside Dhaka: <strong>10 working days</strong></div>
                <div style={{ marginTop: 4 }}>• <strong>7 to 10 Days</strong> Return Guarantee</div>
              </div>

              <div className={styles.trust}><ShieldCheck size={14} /> Secure 256-bit SSL Encryption</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense fallback={<div className={styles.checkoutPage}><div className="container"><h1 className={styles.pageTitle}>Checkout</h1></div></div>}>
      <CheckoutContent />
    </Suspense>
  );
}
