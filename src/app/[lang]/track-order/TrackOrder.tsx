'use client';

import { useState } from 'react';
import { isAxiosError } from 'axios';
import { Check, Package, Search } from 'lucide-react';
import { useSearchParams } from '@/i18n/navigation';
import { useLocale, useT, useTr } from '@/i18n/LocaleProvider';
import { ordersApi, type TrackedLine, type TrackedOrder } from '@/lib/api';
import { bdMobile } from '@/lib/phone';
import { getImageUrl } from '@/lib/imageUrl';
import styles from './track.module.css';

const STEPS = ['Placed', 'Verified', 'InProgress', 'Done'] as const;
const stepText = (status: string) => (status === 'InProgress' ? 'In progress' : status);

export default function TrackOrder() {
  const tr = useTr();
  const t = useT();
  const locale = useLocale();
  const searchParams = useSearchParams();
  const [orderNumber, setOrderNumber] = useState(searchParams.get('order') ?? '');
  const [phone, setPhone] = useState('');
  const [order, setOrder] = useState<TrackedOrder | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const mobile = bdMobile(phone);
    if (!mobile) { setError(tr('Enter a valid Bangladeshi mobile number.')); return; }
    setLoading(true);
    setError('');
    setOrder(null);
    try {
      setOrder((await ordersApi.track(orderNumber.trim(), mobile)).data);
    } catch (err) {
      const status = isAxiosError(err) ? err.response?.status : undefined;
      setError(tr(status === 404 ? 'We could not find an order with that number and phone.'
        : status === 429 ? 'Too many tries. Please wait a minute.'
        : 'Something went wrong. Please try again.'));
    } finally {
      setLoading(false);
    }
  };

  const cancelled = order?.status === 'Cancelled';
  const stepIndex = order ? STEPS.indexOf(order.status as typeof STEPS[number]) : -1;
  const statusLabel = order ? (order.awaitingPayment ? tr('Awaiting payment') : tr(stepText(order.status))) : '';

  return (
    <div className={styles.page}>
      <div className={`container ${styles.inner}`}>
        <h1 className={styles.title}>{tr('Track your order')}</h1>
        <p className={styles.lead}>{tr('Enter your order number and the phone number you used at checkout.')}</p>

        <form className={styles.form} onSubmit={submit}>
          <label className={styles.field}>
            <span>{tr('Order number')}</span>
            <input className="input" value={orderNumber} onChange={e => setOrderNumber(e.target.value)} placeholder="ET-000123" required autoComplete="off" />
          </label>
          <label className={styles.field}>
            <span>{tr('Phone number')}</span>
            <input className="input" type="tel" inputMode="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="01XXXXXXXXX" required autoComplete="tel" />
          </label>
          <button type="submit" className="btn btn-primary" disabled={loading}>
            <Search size={16} aria-hidden /> {tr('Track')}
          </button>
        </form>

        {error && <p className={styles.error} role="alert">{error}</p>}

        {order && (
          <section className={styles.result} aria-live="polite">
            <div className={styles.resultHead}>
              <div>
                <h2>#{order.orderNumber}</h2>
                <p className={styles.muted}>
                  {tr('Placed on {date}', { date: new Date(order.createdAt).toLocaleDateString(locale === 'bn' ? 'bn-BD' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) })}
                </p>
              </div>
              <span className={`${styles.badge} ${cancelled ? styles.badgeCancelled : ''}`}>{statusLabel}</span>
            </div>

            {!cancelled && (
              <ol className={styles.steps}>
                {STEPS.map((step, i) => (
                  <li key={step} className={i <= stepIndex ? styles.stepDone : undefined} aria-current={i === stepIndex ? 'step' : undefined}>
                    <span className={styles.dot}>{i <= stepIndex && <Check size={12} aria-hidden />}</span>
                    {tr(stepText(step))}
                  </li>
                ))}
              </ol>
            )}

            <h3 className={styles.subTitle}>{tr('What you ordered')}</h3>
            <ul className={styles.lines}>
              {order.items.map((line, i) => <Line key={`i${i}`} line={line} />)}
              {order.packages.map((pkg, i) => (
                <Line key={`p${i}`} line={pkg} meta={pkg.items.map(item => `${item.name} × ${item.quantity}`).join(', ')} />
              ))}
              {order.services.map((line, i) => <Line key={`s${i}`} line={line} />)}
            </ul>

            <p className={styles.help}>
              {tr('Need help with this order?')}{' '}
              <a href={`https://wa.me/8801329661250?text=${encodeURIComponent(`Hello EdgeTechBD, I want to know about order #${order.orderNumber}.`)}`} target="_blank" rel="noopener noreferrer">
                {t.product.askWhatsApp}
              </a>
            </p>
          </section>
        )}
      </div>
    </div>
  );
}

function Line({ line, meta }: { line: TrackedLine; meta?: string }) {
  const src = getImageUrl(line.imageUrl);
  return (
    <li className={styles.line}>
      {src
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={src} alt="" className={styles.thumb} />
        : <span className={styles.thumb}><Package size={20} aria-hidden /></span>}
      <div className={styles.lineText}>
        <strong>{line.name}</strong>
        {meta && <span className={styles.meta} title={meta}>{meta}</span>}
      </div>
      <span className={styles.qty}>× {line.quantity}</span>
    </li>
  );
}
