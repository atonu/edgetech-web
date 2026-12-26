'use client';
import { useLocale, useT } from '@/i18n/LocaleProvider';
import { DISTRICTS } from '@/lib/districts';

export interface ProfileAddress { phone: string; district: string; address: string }
export const EMPTY_ADDRESS: ProfileAddress = { phone: '', district: '', address: '' };

/** Optional delivery details on an account: sign-up and My account. Checkout fills its form from them. */
export default function AddressFields({ value, onChange, groupClassName }: {
  value: ProfileAddress;
  onChange: (value: ProfileAddress) => void;
  /** The form group class of the page it sits on. */
  groupClassName?: string;
}) {
  const locale = useLocale();
  const t = useT().checkout;
  const set = (change: Partial<ProfileAddress>) => onChange({ ...value, ...change });
  return (
    <>
      <div className={groupClassName}>
        <label htmlFor="profile-phone">{t.phone}</label>
        <input id="profile-phone" type="tel" inputMode="tel" autoComplete="tel" className="input" placeholder="01XXXXXXXXX" value={value.phone} onChange={e => set({ phone: e.target.value })} />
      </div>
      <div className={groupClassName}>
        <label htmlFor="profile-district">{t.district}</label>
        <select id="profile-district" className="input" value={value.district} onChange={e => set({ district: e.target.value })}>
          <option value="">{t.districtChoose}</option>
          {DISTRICTS.map(d => <option key={d.en} value={d.en}>{d[locale]}</option>)}
        </select>
      </div>
      <div className={groupClassName}>
        <label htmlFor="profile-address">{t.address}</label>
        <textarea id="profile-address" className="input" rows={2} autoComplete="street-address" placeholder={t.addressHint} value={value.address} onChange={e => set({ address: e.target.value })} />
      </div>
    </>
  );
}
