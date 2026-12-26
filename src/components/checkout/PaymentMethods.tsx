'use client';
import { useLocale, useT } from '@/i18n/LocaleProvider';
import { formatTaka } from '@/lib/money';
import styles from './checkout.module.css';

export type PaymentMethod = 'cod' | 'bkash' | 'card' | 'emi';
export interface EmiPlan { bank: string; months: number; }

const METHODS: PaymentMethod[] = ['cod', 'bkash', 'card', 'emi'];
const EMI_MONTHS = [3, 6, 9, 12, 18, 24, 36];
const EMI_BANKS = [
  'City Bank', 'BRAC Bank', 'Eastern Bank (EBL)', 'Standard Chartered',
  'Mutual Trust Bank (MTB)', 'Dhaka Bank', 'Prime Bank', 'Dutch-Bangla Bank (DBBL)',
];

interface Props {
  value: PaymentMethod;
  onChange: (method: PaymentMethod) => void;
  emi: EmiPlan;
  onEmiChange: (plan: EmiPlan) => void;
  /** Order total, for the monthly amount. */
  total: number;
  /** Online methods only: paying for a cash on delivery order. */
  hideCash?: boolean;
}

/** Payment choices, shared by the checkout and the "pay again" page. */
export default function PaymentMethods({ value, onChange, emi, onEmiChange, total, hideCash }: Props) {
  const locale = useLocale();
  const t = useT().checkout;
  return (
    <div role="radiogroup" aria-label={t.payment} className={styles.options}>
      {METHODS.filter(method => !hideCash || method !== 'cod').map(method => (
        <div key={method} className={`${styles.option} ${value === method ? styles.optionActive : ''}`}>
          <label className={styles.optionLabel}>
            <input type="radio" name="payment" value={method} checked={value === method} onChange={() => onChange(method)} />
            <span>
              <strong>{t.methods[method].label}</strong>
              <small>{t.methods[method].hint}</small>
            </span>
          </label>
          {method === 'emi' && value === 'emi' && (
            <div className={styles.emi}>
              <label>
                {t.emiBank}
                <select className="input" value={emi.bank} onChange={e => onEmiChange({ ...emi, bank: e.target.value })}>
                  {EMI_BANKS.map(bank => <option key={bank} value={bank}>{bank}</option>)}
                </select>
              </label>
              <label>
                {t.emiMonths}
                <select className="input" value={emi.months} onChange={e => onEmiChange({ ...emi, months: Number(e.target.value) })}>
                  {EMI_MONTHS.map(months => <option key={months} value={months}>{t.months(months)}</option>)}
                </select>
              </label>
              <strong>{t.perMonth(formatTaka(Math.round(total / emi.months), locale))}</strong>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
