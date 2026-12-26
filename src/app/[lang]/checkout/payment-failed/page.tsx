'use client';
import { Suspense, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import Link from '@/i18n/Link';
import { useLocale, useT } from '@/i18n/LocaleProvider';
import { useRouter, useSearchParams } from '@/i18n/navigation';
import PaymentMethods, { type EmiPlan, type PaymentMethod } from '@/components/checkout/PaymentMethods';
import styles from '@/components/checkout/checkout.module.css';
import { Spinner } from '@/components/ui/Spinner';
import { RetryInfo, ordersApi } from '@/lib/api';
import { finishPurchase, loadOrderAccess, loadPendingPurchase, saveOrderAccess, savePendingPurchase } from '@/lib/checkoutStorage';
import { formatTaka } from '@/lib/money';
import { useCartStore } from '@/store/useCartStore';

type Reason = 'failed' | 'cancelled' | 'unverified' | 'pending' | 'cod';

/** Where buyers land when an online payment does not go through. The same order can be paid again or switched to cash. */
function PayAgain() {
  const router = useRouter();
  const params = useSearchParams();
  const locale = useLocale();
  const t = useT().retry;
  const checkout = useT().checkout;
  const clearCart = useCartStore(s => s.clearCart);

  const orderNumber = params.get('orderNumber');
  const reasonParam = params.get('reason') ?? '';
  const reason = (reasonParam in t.titles ? reasonParam : 'failed') as Reason;
  const gatewayMessage = params.get('message')?.slice(0, 150);

  const [info, setInfo] = useState<RetryInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [method, setMethod] = useState<PaymentMethod>('bkash');
  const [emi, setEmi] = useState<EmiPlan>({ bank: 'City Bank', months: 12 });
  const [busy, setBusy] = useState(false);

  /** Null when this browser cannot show that the order is its own, for example after changing phones. */
  const load = async () => {
    if (!orderNumber) return null;
    try {
      const { data } = await ordersApi.getRetry(orderNumber, loadOrderAccess(orderNumber)?.token);
      if (data.state === 'paid') router.replace(`/checkout/success?orderNumber=${encodeURIComponent(orderNumber)}&paid=1`);
      return data;
    } catch {
      return null;
    }
  };

  useEffect(() => {
    let active = true;
    load().then(data => {
      if (!active) return;
      setInfo(data);
      if (data?.paymentMethod === 'card' || data?.paymentMethod === 'emi') setMethod(data.paymentMethod);
      // A cash order's method stays 'cod' until an online payment goes through, so pick an online method here.
      setLoading(false);
    });
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- load once per order
  }, [orderNumber]);

  const checkAgain = async () => {
    setBusy(true);
    const data = await load();
    if (data?.state === 'paid') return;
    toast(t.stillChecking);
    setBusy(false);
  };

  const taka = (amount: number) => formatTaka(amount, locale);
  const codCharge = method === 'cod' ? info?.codCharge ?? 0 : 0;
  const total = (info?.goodsTotal ?? 0) + (info?.deliveryCharge ?? 0) + codCharge;

  const pay = async () => {
    if (!orderNumber) return;
    setBusy(true); // stays on while the browser leaves this page
    try {
      const { data } = await ordersApi.retry(orderNumber, {
        paymentMethod: method,
        token: loadOrderAccess(orderNumber)?.token,
        expectedTotal: total,
        ...(method === 'emi' && { emiTenureMonths: emi.months, emiBank: emi.bank }),
      });
      if (data.invoiceToken) saveOrderAccess({ orderNumber, token: data.invoiceToken });
      const pending = loadPendingPurchase();
      const updated = pending && {
        ...pending,
        purchase: { ...pending.purchase, value: total, paymentMethod: method, isEmi: method === 'emi', emiTenureMonths: emi.months, emiBank: emi.bank },
      };
      if (data.gatewayUrl) {
        savePendingPurchase(updated);
        window.location.href = data.gatewayUrl;
        return;
      }
      if (updated) finishPurchase(updated, data.orderId);
      clearCart();
      router.push(`/checkout/success?orderNumber=${encodeURIComponent(orderNumber)}`);
    } catch (err) {
      const problem = (err as { response?: { data?: { code?: string; message?: string } } }).response?.data;
      toast.error(problem?.code === 'price_changed' ? checkout.pricesUpdated : problem?.message || checkout.failed);
      setInfo(await load());
      setBusy(false);
    }
  };

  // "Back" from the payment page can bring this page back with its button still busy.
  useEffect(() => {
    const onShow = (event: PageTransitionEvent) => { if (event.persisted) setBusy(false); };
    window.addEventListener('pageshow', onShow);
    return () => window.removeEventListener('pageshow', onShow);
  }, []);

  // A cash on delivery order paying online: no cash option, and wording that says the order is safe.
  const cashOrder = info?.state === 'open' && info.paymentMethod === 'cod';
  const gone = info?.unavailable ?? [];
  const checking = reason === 'unverified';
  const canPay = info?.state === 'open' && !checking && gone.length === 0;

  let body = cashOrder ? t.cashBody : t.failedBody;
  if (checking) body = t.unverifiedBody;
  else if (gone.length > 0) body = t.unavailable(gone.join(', '));
  else if (!loading && !canPay && info?.state !== 'paid') body = t.closed;

  return (
    <div className={styles.page} data-buy-bar={canPay || undefined}>
      <div className={`container ${styles.narrow}`}>
        <section className={styles.card}>
          <h1>{t.titles[reason]}</h1>
          <p>{body}</p>
          <dl className={styles.facts}>
            {orderNumber && <div><dt>{t.orderNumber}</dt><dd>#{orderNumber}</dd></div>}
            {gatewayMessage && <div><dt>{t.reason}</dt><dd>{gatewayMessage}</dd></div>}
          </dl>
          <div className={styles.links}>
            {checking && <button type="button" className="btn btn-primary" onClick={checkAgain} disabled={busy}>{t.checkAgain}</button>}
            {!loading && !canPay && !checking && <Link href="/checkout" className="btn btn-primary">{t.newOrder}</Link>}
            <Link href="/contact" className="btn btn-outline">{t.contact}</Link>
          </div>
        </section>

        {loading && !checking && <p className="text-muted">{t.loading}</p>}

        {canPay && (
          <section className={styles.card}>
            <h2>{t.howToPay}</h2>
            <PaymentMethods value={method} onChange={setMethod} emi={emi} onEmiChange={setEmi} total={total} hideCash={cashOrder} />
            <ul className={`${styles.lines} ${styles.retryLines}`}>
              {info.lines?.map((line, index) => (
                <li key={index} className={`${styles.line} ${styles.lineNoImage}`}>
                  <span className={styles.lineName}>{line.name}<small>{checkout.quantity(line.quantity)}</small></span>
                  <span className={styles.linePrice}>{taka(line.total)}</span>
                </li>
              ))}
            </ul>
            <dl className={styles.totals}>
              {!!info.deliveryCharge && <div><dt>{checkout.delivery}</dt><dd>{taka(info.deliveryCharge)}</dd></div>}
              {codCharge > 0 && <div><dt>{checkout.codCharge}</dt><dd>{taka(codCharge)}</dd></div>}
              <div className={styles.grand}><dt>{checkout.total}</dt><dd>{taka(total)}</dd></div>
            </dl>
            <button type="button" className={styles.placeBtn} onClick={pay} disabled={busy}>
              {busy ? <Spinner size={16} /> : method === 'cod' ? t.switchToCash(taka(total)) : t.payAgain(taka(total))}
            </button>
          </section>
        )}
      </div>
    </div>
  );
}

export default function PaymentFailedPage() {
  return (
    <Suspense fallback={null}>
      <PayAgain />
    </Suspense>
  );
}
