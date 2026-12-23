'use client';

import { useTr } from '@/i18n/LocaleProvider';
import Link from '@/i18n/Link';
import { useRouter } from '@/i18n/navigation';
import { useEffect, useRef } from 'react';
import { LogOut } from 'lucide-react';
import { useAuthStore } from '@/store/useAuthStore';
import styles from './account.module.css';

export default function AccountPage() {
  const tr = useTr();
  const router = useRouter();
  const { user, isAuthenticated, isHydrated, logout } = useAuthStore();
  const loggingOut = useRef(false);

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
            <h3>{tr('Profile')}</h3>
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
            </div>

            <div className={styles.actions}>
              <Link href="/account/orders" className="btn btn-primary">{tr('View orders')}</Link>
              <Link href="/products" className="btn btn-ghost">{tr('Continue shopping')}</Link>
              <button type="button" onClick={handleLogout} className={`btn btn-ghost ${styles.logoutBtn}`}>
                <LogOut size={16} /> {tr('Log out')}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
