'use client';
import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import { Package, Zap } from 'lucide-react';
import toast from 'react-hot-toast';
import Link from '@/i18n/Link';
import { useLocale, useT } from '@/i18n/LocaleProvider';
import { useRouter, useSearchParams } from '@/i18n/navigation';
import PaymentMethods, { type EmiPlan, type PaymentMethod } from '@/components/checkout/PaymentMethods';
import styles from '@/components/checkout/checkout.module.css';
import { Spinner } from '@/components/ui/Spinner';
import { useDeliveryRates } from '@/hooks/useDeliveryRates';
import { adIdentifiers } from '@/lib/adIdentifiers';
import { DeliveryArea, ServiceItemDto, UnavailableLine, UserDto, authApi, leadsApi, ordersApi, servicesApi } from '@/lib/api';
import { finishPurchase, forgetLead, leadId, loadDetails, loadLeadId, loadPendingPurchase, saveDetails, saveOrderAccess, savePendingPurchase } from '@/lib/checkoutStorage';
import { DISTRICTS } from '@/lib/districts';
import { itemFromCartItem, trackAddPaymentInfo, trackAddShippingInfo, trackBeginCheckout, trackCheckoutError } from '@/lib/gtm';
import { getImageUrl } from '@/lib/imageUrl';
import { formatTaka } from '@/lib/money';
import { bdMobile } from '@/lib/phone';
import { useAuthStore } from '@/store/useAuthStore';
import { useCartStore } from '@/store/useCartStore';

const EMPTY_FORM = { phone: '', fullName: '', address: '', district: '', deliveryArea: null as DeliveryArea | null, notes: '' };
type Form = typeof EMPTY_FORM;
type FieldName = 'phone' | 'fullName' | 'deliveryArea' | 'district' | 'address' | 'terms';

interface OrderError {
  response?: { data?: { code?: string; message?: string; unavailable?: UnavailableLine[]; orderNumber?: string; invoiceToken?: string } };
}

const payAgainUrl = (orderNumber: string, reason: string) =>
  `/checkout/payment-failed?orderNumber=${encodeURIComponent(orderNumber)}&reason=${reason}`;

// Read once per page load: moving around the shop afterwards is not "Back" from the payment page.
let cameBack = typeof window !== 'undefined'
  && (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type === 'back_forward';

/** The service in ?serviceId=, or null. `loading` until it is known. */
function useRequestedService() {
  const params = useSearchParams();
  const raw = params.get('serviceId');
  const id = Number(raw);
  const units = Math.max(1, Math.min(10000, Number(params.get('units')) || 1));
  const [loaded, setLoaded] = useState<{ raw: string; service: ServiceItemDto | null } | null>(null);

  useEffect(() => {
    if (!raw) return;
    let active = true;
    servicesApi.getAll()
      .then(res => { if (active) setLoaded({ raw, service: res.data.find(s => s.id === id) ?? null }); })
      .catch(() => { if (active) setLoaded({ raw, service: null }); });
    return () => { active = false; };
  }, [raw, id]);

  const service = raw && loaded?.raw === raw ? loaded.service : null;
  return { requested: Boolean(raw), loading: Boolean(raw) && loaded?.raw !== raw, service, units: service?.isPerUnit ? units : 1 };
}

function Checkout() {
  const router = useRouter();
  const locale = useLocale();
  const t = useT().checkout;
  const areaText = useT().product;
  const { items, packages, total, clearCart, removeItem, removePackage, syncPrices } = useCartStore();
  const { user, setUser, isHydrated } = useAuthStore();
  const rates = useDeliveryRates();
  const { requested: serviceRequested, loading: serviceLoading, service, units } = useRequestedService();

  const [mounted, setMounted] = useState(false);
  const [form, setForm] = useState<Form>(EMPTY_FORM);
  const [restored, setRestored] = useState(false);
  const [method, setMethod] = useState<PaymentMethod>('cod');
  const [emi, setEmi] = useState<EmiPlan>({ bank: 'City Bank', months: 12 });
  const [agreed, setAgreed] = useState(false); // must start unticked
  const [showErrors, setShowErrors] = useState(false);
  const [unavailable, setUnavailable] = useState<UnavailableLine[]>([]);
  const [placing, setPlacing] = useState(false);
  const placedOrder = useRef<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  // The cart and the saved details are in the browser, so both are only known after the page opens.
  // Signed in: the form comes from the account's profile, never from details a guest left in this browser.
  // Waits until the sign-in is read back from the browser, so a signed-in user is never shown a guest's details.
  const filled = useRef(false);
  useEffect(() => {
    if (!isHydrated || filled.current) return;
    filled.current = true;
    const fromProfile = (u: UserDto) => setForm(current => ({
      ...current,
      fullName: `${u.firstName} ${u.lastName}`.trim(),
      phone: u.phone ?? '',
      district: u.district ?? '',
      address: u.address ?? '',
      deliveryArea: u.district ? (u.district === 'Dhaka' ? 'InsideDhaka' : 'OutsideDhaka') : null,
    }));
    if (user) {
      fromProfile(user);
      authApi.me().then(res => { setUser(res.data); fromProfile(res.data); }).catch(() => {});
    } else {
      const saved = loadDetails();
      if (saved) {
        setForm(current => ({ ...current, ...saved }));
        setRestored(true);
      }
    }
    setMounted(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fill the form once
  }, [isHydrated]);

  // "Back" from the payment page returns here, either freshly loaded or as it was left. The order exists already,
  // so go on to paying for it instead of placing it twice.
  useEffect(() => {
    const unpaid = cameBack ? loadPendingPurchase()?.purchase.transactionId : null;
    cameBack = false;
    if (unpaid) router.replace(payAgainUrl(unpaid, 'pending'));
    const onShow = (event: PageTransitionEvent) => {
      if (event.persisted && placedOrder.current) router.replace(payAgainUrl(placedOrder.current, 'pending'));
    };
    window.addEventListener('pageshow', onShow);
    return () => window.removeEventListener('pageshow', onShow);
  }, [router]);

  const set = (change: Partial<Form>) => setForm(current => ({ ...current, ...change }));

  const lines = useMemo(() => ({
    items: items.map(i => ({ productId: i.productId, quantity: i.quantity })),
    packages: packages.map(p => ({ packageId: p.packageId, quantity: p.quantity })),
    services: service ? [{ serviceId: service.id, quantity: units }] : [],
  }), [items, packages, service, units]);
  const linesKey = JSON.stringify(lines);
  const hasLines = items.length + packages.length + lines.services.length > 0;

  // Prices in the cart can be days old, so today's prices replace them.
  const checkPrices = (announce = true) => ordersApi.quote(lines).then(res => {
    setUnavailable(res.data.unavailable);
    if (syncPrices(res.data) && announce) toast(t.pricesUpdated);
  }).catch(() => {}); // the server checks the total again when the order is placed
  useEffect(() => {
    if (mounted && hasLines && !placedOrder.current) checkPrices();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- linesKey stands for the lines
  }, [mounted, hasLines, linesKey]);

  // ----- Totals. They must match OrdersController.ApplyLinesAndTotals.
  const needsDelivery = items.length + packages.length > 0; // services alone are not shipped
  const goodsTotal = total() + (service ? service.price * units : 0);
  const codCharge = method === 'cod' ? Math.round(goodsTotal / 100) : 0;
  // Null until it is known: no area chosen yet, or the charges could not be loaded.
  const deliveryCharge = !needsDelivery ? 0
    : rates && form.deliveryArea ? (form.deliveryArea === 'InsideDhaka' ? rates.insideDhaka : rates.outsideDhaka)
    : null;
  const totalAmount = goodsTotal + codCharge + (deliveryCharge ?? 0);

  // ----- Form checks
  const phone = bdMobile(form.phone);
  const askDistrict = !needsDelivery || form.deliveryArea === 'OutsideDhaka';
  const district = needsDelivery && form.deliveryArea === 'InsideDhaka' ? 'Dhaka' : form.district;
  const errors: Partial<Record<FieldName, string>> = {
    ...(!phone && { phone: t.phoneError }),
    ...(!form.fullName.trim() && { fullName: t.nameError }),
    ...(needsDelivery && !form.deliveryArea && { deliveryArea: t.areaError }),
    ...(askDistrict && !form.district && { district: t.districtError }),
    ...(form.address.trim().length < 5 && { address: t.addressError }),
  };
  const addressReady = Object.keys(errors).length === 0;
  if (!agreed) errors.terms = t.agreeError;
  const errorFor = (field: FieldName) => (showErrors ? errors[field] : undefined);
  const describe = (field: FieldName) => ({ 'aria-invalid': !!errorFor(field), 'aria-describedby': errorFor(field) ? `${field}-error` : undefined });
  const errorText = (field: FieldName) => errorFor(field) && <span id={`${field}-error`} className={styles.error}>{errorFor(field)}</span>;

  // ----- Remember the details here, and on the server once the phone number is valid
  useEffect(() => {
    if (!mounted) return;
    const timer = setTimeout(() => {
      if (placedOrder.current) return;
      const { phone: typedPhone, fullName, address, district: typedDistrict, deliveryArea } = form;
      // Only for guests: a signed-in user's details live on their account, and must not be left for the next guest.
      if (!user && (typedPhone || fullName || address)) saveDetails({ phone: typedPhone, fullName, address, district: typedDistrict, deliveryArea });
      const id = phone && hasLines ? leadId() : null;
      if (id && phone) {
        leadsApi.save(id, { ...lines, phone, name: fullName, address, district, deliveryArea: deliveryArea ?? undefined }).catch(() => {});
      }
    }, 1500);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- linesKey stands for the lines
  }, [mounted, form, linesKey]);

  const clearDetails = () => {
    const id = loadLeadId();
    if (id) leadsApi.remove(id).catch(() => {});
    forgetLead();
    saveDetails(null);
    setForm(current => ({ ...EMPTY_FORM, notes: current.notes }));
    setRestored(false);
    setShowErrors(false);
  };

  // ----- Funnel events, once per visit
  const fired = useRef(new Set<string>());
  const fireOnce = (key: string, fn: () => void) => {
    if (fired.current.has(key)) return;
    fired.current.add(key);
    fn();
  };
  useEffect(() => {
    if (!mounted || items.length === 0) return;
    const ga4Items = items.map(i => itemFromCartItem(i));
    fireOnce('begin_checkout', () => trackBeginCheckout(ga4Items));
    if (addressReady) fireOnce('add_shipping_info', () => trackAddShippingInfo(ga4Items, district));
  }, [mounted, items, addressReady, district]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (placing) return;
    const missing = Object.keys(errors);
    if (missing.length > 0) {
      setShowErrors(true);
      trackCheckoutError(`missing_${missing[0]}`);
      // Wait for the messages to appear, then go to the first one.
      requestAnimationFrame(() => {
        const first = formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
        first?.scrollIntoView({ block: 'center', behavior: 'smooth' });
        first?.focus({ preventScroll: true });
      });
      return;
    }
    if (unavailable.length > 0) {
      toast.error(t.removeUnavailable);
      return;
    }

    const ga4Items = items.map(i => itemFromCartItem(i));
    fireOnce('add_payment_info', () => trackAddPaymentInfo(ga4Items, method));
    const isEmi = method === 'emi';
    const purchaseFor = (orderNumber: string) => ({
      purchase: {
        transactionId: orderNumber, items: ga4Items, value: totalAmount, shipping: deliveryCharge ?? 0,
        paymentMethod: method, isEmi, emiTenureMonths: emi.months, emiBank: emi.bank, city: district,
      },
      reviewItems: items.map(i => ({ productId: i.productId, name: i.productName, image: i.imageUrl || '' })),
    });
    const remember = (orderNumber: string, token?: string) => {
      placedOrder.current = orderNumber;
      forgetLead();
      if (token) saveOrderAccess({ orderNumber, token });
    };

    setPlacing(true); // stays on while the browser leaves this page
    try {
      const { data } = await ordersApi.place({
        ...lines,
        ...adIdentifiers(),
        shippingAddress: {
          fullName: form.fullName.trim(), phone: phone!, address: form.address.trim(),
          city: district, state: '', postalCode: '', country: 'Bangladesh',
        },
        customer: { fullName: form.fullName.trim(), phone: phone!, email: user?.email ?? '' },
        notes: form.notes.trim(),
        paymentMethod: method,
        isEmi,
        emiTenureMonths: isEmi ? emi.months : undefined,
        emiBank: isEmi ? emi.bank : undefined,
        deliveryArea: deliveryCharge !== null ? form.deliveryArea ?? undefined : undefined,
        expectedTotal: totalAmount,
        leadId: loadLeadId() ?? undefined,
      });
      const orderNumber = data.orderNumber || `ET-${data.orderId}`;
      remember(orderNumber, data.invoiceToken);

      // Online payment: the cart and purchase tracking wait until the API has confirmed the payment
      // and sent the buyer back to /checkout/success?paid=1.
      if (data.gatewayUrl) {
        savePendingPurchase(purchaseFor(orderNumber));
        window.location.href = data.gatewayUrl;
        return;
      }
      finishPurchase(purchaseFor(orderNumber), data.orderId);
      router.push(`/checkout/success?orderNumber=${encodeURIComponent(orderNumber)}`);
      clearCart();
    } catch (err) {
      const problem = (err as OrderError).response?.data;
      trackCheckoutError(problem?.code ?? 'order_api_failed');
      if (problem?.orderNumber && problem.invoiceToken) {
        // The order is saved but the payment page did not open: offer to pay again.
        remember(problem.orderNumber, problem.invoiceToken);
        savePendingPurchase(purchaseFor(problem.orderNumber));
        router.push(payAgainUrl(problem.orderNumber, 'failed'));
        return;
      }
      if (problem?.code === 'price_changed') {
        toast.error(t.pricesUpdated);
        checkPrices(false);
      } else if (problem?.unavailable) {
        setUnavailable(problem.unavailable);
        toast.error(t.removeUnavailable);
      } else {
        toast.error(problem?.message || t.failed);
      }
      setPlacing(false);
    }
  };

  if (!mounted || serviceLoading) {
    return (
      <div className={styles.page}>
        <div className="container"><h1>{t.title}</h1><div className={styles.message}><Spinner size={28} /></div></div>
      </div>
    );
  }

  if (!placing && ((serviceRequested && !service) || !hasLines)) {
    return (
      <div className={styles.page}>
        <div className={`container ${styles.message}`}>
          <h1>{serviceRequested ? t.serviceGone : t.empty}</h1>
          {!serviceRequested && <p className="text-muted">{t.emptyBody}</p>}
          <Link href={serviceRequested ? '/services' : '/products'} className="btn btn-primary">{serviceRequested ? t.browseServices : t.browse}</Link>
        </div>
      </div>
    );
  }

  const taka = (amount: number) => formatTaka(amount, locale);
  const isGone = (kind: UnavailableLine['kind'], id: number) => unavailable.some(u => u.kind === kind && u.id === id);
  const summaryLines = [
    ...packages.map(p => ({
      key: `package-${p.packageId}`, name: p.name, image: p.imageUrl, icon: Package, quantity: p.quantity,
      total: p.packagePrice * p.quantity, gone: isGone('package', p.packageId), remove: () => removePackage(p.packageId),
    })),
    ...items.map(i => ({
      key: `product-${i.productId}`, name: i.productName, image: i.imageUrl, icon: Zap, quantity: i.quantity,
      total: (i.discountPrice ?? i.price) * i.quantity, gone: isGone('product', i.productId), remove: () => removeItem(i.productId),
    })),
    ...(service ? [{
      key: 'service', name: service.name, image: service.images[0], icon: Zap, quantity: units,
      total: service.price * units, gone: isGone('service', service.id), remove: null,
    }] : []),
  ];
  const areas = [
    { value: 'InsideDhaka', label: areaText.insideDhaka, charge: rates?.insideDhaka, days: 5 },
    { value: 'OutsideDhaka', label: areaText.outsideDhaka, charge: rates?.outsideDhaka, days: 10 },
  ] as const;

  return (
    <div className={styles.page} data-buy-bar>
      <div className="container">
        <h1>{t.title}</h1>
        <form ref={formRef} className={styles.layout} onSubmit={handleSubmit} noValidate>
          <div className={styles.main}>
            <section className={styles.card}>
              <h2>{t.details}</h2>
              <div className={styles.fields}>
                {restored && (
                  <div className={styles.saved}>
                    <span>{t.saved}</span>
                    <button type="button" className={styles.textButton} onClick={clearDetails}>{t.clear}</button>
                  </div>
                )}

                <div className={styles.field}>
                  <label htmlFor="phone">{t.phone}</label>
                  <input id="phone" className="input" type="tel" inputMode="tel" autoComplete="tel" placeholder="01XXXXXXXXX"
                    value={form.phone} onChange={e => set({ phone: e.target.value })} {...describe('phone')} />
                  {errorText('phone')}
                  <span className={styles.hint}>{t.notice} <Link href="/privacy" target="_blank">{t.privacy}</Link></span>
                </div>

                <div className={styles.field}>
                  <label htmlFor="fullName">{t.name}</label>
                  <input id="fullName" className="input" autoComplete="name"
                    value={form.fullName} onChange={e => set({ fullName: e.target.value })} {...describe('fullName')} />
                  {errorText('fullName')}
                </div>

                {needsDelivery && (
                  <div className={styles.field} role="radiogroup" aria-labelledby="area-label" tabIndex={-1} {...describe('deliveryArea')}>
                    <span id="area-label" className={styles.legend}>{t.area}</span>
                    <div className={styles.areas}>
                      {areas.map(area => (
                        <div key={area.value} className={`${styles.option} ${form.deliveryArea === area.value ? styles.optionActive : ''}`}>
                          <label className={styles.optionLabel}>
                            <input type="radio" name="deliveryArea" value={area.value}
                              checked={form.deliveryArea === area.value} onChange={() => set({ deliveryArea: area.value })} />
                            <span>
                              <strong>{area.label}</strong>
                              <small>{area.charge !== undefined && `${taka(area.charge)} · `}{areaText.days(area.days)}</small>
                            </span>
                          </label>
                        </div>
                      ))}
                    </div>
                    {errorText('deliveryArea')}
                  </div>
                )}

                {askDistrict && (
                  <div className={styles.field}>
                    <label htmlFor="district">{t.district}</label>
                    <select id="district" className="input" value={form.district} onChange={e => set({ district: e.target.value })} {...describe('district')}>
                      <option value="">{t.districtChoose}</option>
                      {DISTRICTS.map(d => <option key={d.en} value={d.en}>{d[locale]}</option>)}
                    </select>
                    {errorText('district')}
                  </div>
                )}

                <div className={styles.field}>
                  <label htmlFor="address">{t.address}</label>
                  <textarea id="address" className="input" rows={2} autoComplete="street-address" placeholder={t.addressHint}
                    value={form.address} onChange={e => set({ address: e.target.value })} {...describe('address')} />
                  {errorText('address')}
                </div>

                <div className={styles.field}>
                  <label htmlFor="notes">{t.note}</label>
                  <input id="notes" className="input" value={form.notes} onChange={e => set({ notes: e.target.value })} />
                </div>
              </div>
            </section>

            <section className={styles.card}>
              <h2>{t.payment}</h2>
              <PaymentMethods value={method} onChange={setMethod} emi={emi} onEmiChange={setEmi} total={totalAmount} />
            </section>
          </div>

          <section className={`${styles.card} ${styles.summary}`}>
            <div className={styles.summaryHead}>
              <h2>{t.summary}</h2>
              {needsDelivery && <Link href="/cart">{t.editCart}</Link>}
            </div>
            <ul className={styles.lines}>
              {summaryLines.map(line => (
                <li key={line.key} className={styles.line}>
                  <span className={styles.lineImage}>
                    {line.image
                      ? <Image src={getImageUrl(line.image)!} alt="" fill sizes="48px" style={{ objectFit: 'cover' }} />
                      : <line.icon size={18} aria-hidden />}
                  </span>
                  <span className={styles.lineName}>
                    {line.name}
                    {line.gone ? (
                      <span className={styles.lineGone}>
                        {t.unavailable}
                        {line.remove && <button type="button" className={styles.textButton} onClick={line.remove}>{t.remove}</button>}
                      </span>
                    ) : <small>{t.quantity(line.quantity)}</small>}
                  </span>
                  <span className={styles.linePrice}>{taka(line.total)}</span>
                </li>
              ))}
            </ul>

            <dl className={styles.totals}>
              <div><dt>{t.subtotal}</dt><dd>{taka(goodsTotal)}</dd></div>
              {needsDelivery && (
                <div><dt>{t.delivery}</dt><dd>{deliveryCharge !== null ? taka(deliveryCharge) : rates ? t.chooseArea : t.byPhone}</dd></div>
              )}
              {codCharge > 0 && <div><dt>{t.codCharge}</dt><dd>{taka(codCharge)}</dd></div>}
              <div className={styles.grand}><dt>{deliveryCharge !== null ? t.total : t.totalBeforeDelivery}</dt><dd>{taka(totalAmount)}</dd></div>
            </dl>

            <label className={styles.agree}>
              <input type="checkbox" checked={agreed} onChange={e => setAgreed(e.target.checked)} {...describe('terms')} />
              <span>
                {t.agree.before}<Link href="/terms" target="_blank">{t.agree.terms}</Link>
                {t.agree.middle}<Link href="/privacy" target="_blank">{t.agree.privacy}</Link>
                {t.agree.and}<Link href="/refund-policy" target="_blank">{t.agree.refund}</Link>{t.agree.after}
              </span>
            </label>
            {errorText('terms')}

            <button type="submit" className={styles.placeBtn} disabled={placing}>
              {placing ? <><Spinner size={16} /> {t.placing}</> : method === 'cod' ? t.place(taka(totalAmount)) : t.pay(taka(totalAmount))}
            </button>
          </section>
        </form>
      </div>
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense fallback={null}>
      <Checkout />
    </Suspense>
  );
}
