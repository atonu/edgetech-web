'use client';

import { useTr } from '@/i18n/LocaleProvider';
import Link from '@/i18n/Link';
import { useRouter } from '@/i18n/navigation';
import { useEffect, useRef, useState } from 'react';
import { LogOut, Pencil } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuthStore } from '@/store/useAuthStore';
import { authApi } from '@/lib/api';
import { bdMobile } from '@/lib/phone';
import { DISTRICTS } from '@/lib/districts';
import { useLocale } from '@/i18n/LocaleProvider';
import AddressFields, { type ProfileAddress } from '@/components/account/AddressFields';
import styles from './account.module.css';

export default function AccountPage() {
  const tr = useTr();
  const router = useRouter();
  const locale = useLocale();
  const { user, isAuthenticated, isHydrated, logout, setUser } = useAuthStore();
  const loggingOut = useRef(false);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState({ firstName: '', lastName: '' });
  const [address, setAddress] = useState<ProfileAddress>({ phone: '', district: '', address: '' });

  // The saved sign-in may be older than the profile, so load it fresh.
  useEffect(() => {
    if (!isHydrated || !isAuthenticated) return;
    authApi.me().then(res => setUser(res.data)).catch(() => {});
  }, [isHydrated, isAuthenticated, setUser]);

  const startEditing = () => {
    if (!user) return;
    setName({ firstName: user.firstName, lastName: user.lastName });
    setAddress({ phone: user.phone ?? '', district: user.district ?? '', address: user.address ?? '' });
    setEditing(true);
  };

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const phone = address.phone.trim() ? bdMobile(address.phone) : '';
    if (phone === null) { toast.error(tr('Enter a valid Bangladeshi mobile number.')); return; }
    setSaving(true);
    try {
      const res = await authApi.updateMe({
        firstName: name.firstName.trim(),
        lastName: name.lastName.trim(),
        phone: phone || undefined,
        district: address.district || undefined,
        address: address.address.trim() || undefined,
      });
      setUser(res.data);
      setEditing(false);
      toast.success(tr('Profile saved'));
    } catch {
      toast.error(tr('Could not save your profile.'));
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = () => {
    loggingOut.current = true; // go home, not to the login redirect below
    logout();
    router.replace('/');
  };

  useEffect(() => {
    if (isHydrated && !isAuthenticated && !loggingOut.current) {
      router.replace('/auth/login');
    }
  }, [isHydrated, isAuthenticated, router]);

  if (!isHydrated || !isAuthenticated || !user) {
    return null;
  }

  return (
    <div className={styles.accountPage}>
      <div className="container">
        <div className={styles.header}>
          <h1>{tr('My account')}</h1>
          <p className={styles.muted}>{tr('Your details and orders.')}</p>
        </div>

        <div className={styles.grid}>
          <div className={styles.card}>
            <div className={styles.cardHead}>
              <h3>{tr('Profile')}</h3>
              {!editing && (
                <button type="button" className="btn btn-ghost btn-sm" onClick={startEditing}>
                  <Pencil size={14} /> {tr('Edit profile')}
                </button>
              )}
            </div>
            {editing ? (
              <form className={styles.editForm} onSubmit={saveProfile}>
                <div className={styles.row}>
                  <div className={styles.editField}>
                    <label htmlFor="profile-first">{tr('First name')}</label>
                    <input id="profile-first" className="input" value={name.firstName} onChange={e => setName(n => ({ ...n, firstName: e.target.value }))} required autoComplete="given-name" />
                  </div>
                  <div className={styles.editField}>
                    <label htmlFor="profile-last">{tr('Last name')}</label>
                    <input id="profile-last" className="input" value={name.lastName} onChange={e => setName(n => ({ ...n, lastName: e.target.value }))} autoComplete="family-name" />
                  </div>
                </div>
                <AddressFields value={address} onChange={setAddress} groupClassName={styles.editField} />
                <div className={styles.actions}>
                  <button type="submit" className="btn btn-primary" disabled={saving}>{tr('Save')}</button>
                  <button type="button" className="btn btn-ghost" onClick={() => setEditing(false)} disabled={saving}>{tr('Cancel')}</button>
                </div>
              </form>
            ) : (
            <>
            <div className={styles.row}>
              <div>
                <span className={styles.label}>{tr('First name')}</span>
                <span className={styles.value}>{user.firstName}</span>
              </div>
              <div>
                <span className={styles.label}>{tr('Last name')}</span>
                <span className={styles.value}>{user.lastName}</span>
              </div>
              <div>
                <span className={styles.label}>{tr('Email')}</span>
                <span className={styles.value}>{user.email}</span>
              </div>
              <div>
                <span className={styles.label}>{tr('Mobile number')}</span>
                <span className={styles.value}>{user.phone || tr('Not added yet')}</span>
              </div>
              <div className={styles.rowWide}>
                <span className={styles.label}>{tr('Delivery address')}</span>
                <span className={styles.value}>
                  {[user.address, DISTRICTS.find(d => d.en === user.district)?.[locale] ?? user.district].filter(Boolean).join(', ') || tr('Not added yet')}
                </span>
              </div>
            </div>

            <div className={styles.actions}>
              <Link href="/account/orders" className="btn btn-primary">{tr('View orders')}</Link>
              <Link href="/products" className="btn btn-ghost">{tr('Continue shopping')}</Link>
            </div>
            </>
            )}
          </div>
        </div>

        <div className={styles.logoutRow}>
          <button type="button" onClick={handleLogout} className={`btn btn-ghost ${styles.logoutBtn}`}>
            <LogOut size={16} /> {tr('Log out')}
          </button>
        </div>
      </div>
    </div>
  );
}
