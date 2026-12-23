'use client';

import { useEffect, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import Link from '@/i18n/Link';
import { usePathname, useRouter } from '@/i18n/navigation';
import { useAuthStore } from '@/store/useAuthStore';
import { isLowStock, isOutOfStock, useStockStore } from '@/store/useStockStore';
import { adminGroups, adminSections } from './sections';
import styles from './admin.module.css';

/** Checks access and draws the side menu around every admin section. */
export default function AdminShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, isAuthenticated, isHydrated } = useAuthStore();
  const allowed = isHydrated && isAuthenticated && user?.role === 'Admin';
  const [openFor, setOpenFor] = useState<string | null>(null); // phones: the menu closes when the address changes
  const { items, load } = useStockStore();
  const current = adminSections.find(section => pathname === `/admin/${section.slug}`);
  const alerts = (items ?? []).filter(item => isOutOfStock(item) || isLowStock(item)).length;
  const menuOpen = openFor === pathname;

  useEffect(() => {
    if (isHydrated && !allowed) router.replace(isAuthenticated ? '/' : '/auth/login');
  }, [isHydrated, allowed, isAuthenticated, router]);

  // Orders and product edits change stock, so the counts are read again on every section.
  useEffect(() => {
    if (allowed) load();
  }, [allowed, pathname, load]);

  if (!allowed) return null;

  return (
    <div className={styles.adminPage}>
      <div className={`container ${styles.shell}`}>
        <nav className={styles.sideNav} aria-label="Admin">
          <button type="button" className={styles.sideNavToggle} aria-expanded={menuOpen} onClick={() => setOpenFor(menuOpen ? null : pathname)}>
            <span>Admin menu</span>
            {alerts > 0 && <span className={styles.navBadge}>{alerts}</span>}
            <ChevronDown size={18} aria-hidden />
          </button>
          <div className={`${styles.sideNavGroups} ${menuOpen ? styles.sideNavOpen : ''}`}>
            {adminGroups.map(group => (
              <div key={group.label}>
                <p className={styles.sideNavLabel}>{group.label}</p>
                {group.sections.map(section => (
                  <Link
                    key={section.slug}
                    href={`/admin/${section.slug}`}
                    className={styles.sideNavLink}
                    aria-current={section === current ? 'page' : undefined}
                  >
                    {section.label}
                    {section.key === 'stock' && alerts > 0 && (
                      <span className={styles.navBadge} title="Out of stock or running low">{alerts}</span>
                    )}
                  </Link>
                ))}
              </div>
            ))}
          </div>
        </nav>
        <div className={styles.sectionBody}>
          <h1 className={styles.pageTitle}>{current?.label ?? 'Admin'}</h1>
          {children}
        </div>
      </div>
    </div>
  );
}
