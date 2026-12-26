'use client';
import Link from '@/i18n/Link';
import Image from 'next/image';
import { usePathname } from '@/i18n/navigation';
import { useState, useEffect, useRef, useMemo } from 'react';
import { ShoppingCart, Search, Menu, X, User, LogOut, ChevronDown, Package, Shield, Sun, Moon, ArrowRight, Phone, Home, LayoutGrid, MessageCircle, Languages, Truck, LogIn } from 'lucide-react';
import { useCartStore } from '@/store/useCartStore';
import { useAuthStore } from '@/store/useAuthStore';
import { categoriesApi, CategoryDto } from '@/lib/api';
import { BANGLA_PUBLIC, localizePath } from '@/i18n/config';
import { useLocale, useT, useTr } from '@/i18n/LocaleProvider';
import Sheet from '@/components/ui/Sheet';
import { useWhatsAppUrl } from '@/store/useWhatsAppStore';
import SearchSuggestions from './SearchSuggestions';
import styles from './Header.module.css';

const hasProducts = (category: CategoryDto) => (category.productCount ?? 1) > 0; // an older API sends no count: show it

type ThemeMode = 'dark' | 'light';

export default function Header() {
  const pathname = usePathname();
  const locale = useLocale();
  const t = useT().nav;
  const tr = useTr();
  const whatsAppUrl = useWhatsAppUrl();
  const [categorySheetOpen, setCategorySheetOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  // Phones: both bars slide away while scrolling down and come back on any scroll up.
  const [barsHidden, setBarsHidden] = useState(false);
  const lastScrollY = useRef(0);
  const [theme, setTheme] = useState<ThemeMode>('light');

  useEffect(() => {
    const savedTheme = localStorage.getItem('theme') as ThemeMode | null;
    if (savedTheme) {
      setTheme(savedTheme);
      document.documentElement.setAttribute('data-theme', savedTheme);
    }
  }, []);
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [suggestOpen, setSuggestOpen] = useState(false); // phone bar or desktop box has focus
  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [megaMenuOpen, setMegaMenuOpen] = useState<string | null>(null);
  const [expandedMobileCategories, setExpandedMobileCategories] = useState<number[]>([]);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const { count, toggleCart } = useCartStore();
  const { user, isAuthenticated, logout } = useAuthStore();
  const isAdmin = user?.role === 'Admin';
  const userMenuRef = useRef<HTMLDivElement>(null);
  const megaMenuRef = useRef<HTMLDivElement>(null);
  const closeTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      setScrolled(y > 20);
      const delta = y - lastScrollY.current;
      if (Math.abs(delta) > 6) { // ignore tiny jitter
        setBarsHidden(delta > 0 && y > 80);
        lastScrollY.current = y;
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    categoriesApi.getAll().then(r => setCategories(r.data)).catch(() => { });
  }, []);

  const orderedCategories = useMemo(() => {
    const slugPriority: Record<string, number> = {
      'cctv-camera': 1,
      'cctv-surveillance': 1,
      'accessories': 2,
      'storage': 3,
      'access-control': 4,
      'networking': 5,
    };

    return [...categories].sort((a, b) => {
      const pA = slugPriority[a.slug?.toLowerCase() || ''] ?? (a.displayOrder || 99);
      const pB = slugPriority[b.slug?.toLowerCase() || ''] ?? (b.displayOrder || 99);
      if (pA !== pB) return pA - pB;
      return (a.displayOrder || 0) - (b.displayOrder || 0);
    });
  }, [categories]);

  useEffect(() => {
    if (!userMenuOpen) return;
    const onClickOutside = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, [userMenuOpen]);

  useEffect(() => {
    if (!megaMenuOpen) return;
    const onClickOutside = (e: MouseEvent) => {
      if (megaMenuRef.current && !megaMenuRef.current.contains(e.target as Node)) {
        setMegaMenuOpen(null);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, [megaMenuOpen]);

  const handleMegaMenuEnter = () => {
    if (closeTimeoutRef.current) {
      clearTimeout(closeTimeoutRef.current);
      closeTimeoutRef.current = null;
    }
    setMegaMenuOpen('categories');
  };

  const handleMegaMenuLeave = () => {
    if (closeTimeoutRef.current) {
      clearTimeout(closeTimeoutRef.current);
    }
    closeTimeoutRef.current = setTimeout(() => {
      setMegaMenuOpen(null);
      closeTimeoutRef.current = null;
    }, 350);
  };

  useEffect(() => {
    return () => {
      if (closeTimeoutRef.current) {
        clearTimeout(closeTimeoutRef.current);
      }
    };
  }, []);

  const toggleMegaMenu = () => {
    if (closeTimeoutRef.current) {
      clearTimeout(closeTimeoutRef.current);
      closeTimeoutRef.current = null;
    }
    setMegaMenuOpen(prev => (prev === 'categories' ? null : 'categories'));
  };

  const toggleMobileCategory = (id: number) => {
    setExpandedMobileCategories(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    const nextTheme: ThemeMode = theme === 'dark' ? 'light' : 'dark';
    setTheme(nextTheme);
  };

  const closeSuggestions = () => {
    setSuggestOpen(false);
    (document.activeElement as HTMLElement | null)?.blur();
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      window.location.href = localizePath(`/search?q=${encodeURIComponent(searchQuery)}`, locale);
    }
  };

  const otherLanguageUrl = localizePath(pathname, locale === 'bn' ? 'en' : 'bn');

  const navLinks = [
    { href: '/', label: t.home },
    { href: '/products', label: t.products },
    { href: '/services', label: t.services },
    { href: '/packages', label: t.packages, packageLink: true },
    { href: '/package-builder', label: t.builder, highlight: true },
  ];

  const visibleNavLinks = isAdmin
    ? [{ href: '/admin', label: 'Admin', highlight: false }, ...navLinks]
    : navLinks;

  return (
    <>
      <header className={`${styles.header} ${scrolled ? styles.scrolled : ''} ${menuOpen ? styles.headerMenuOpen : ''} ${barsHidden && !menuOpen ? styles.headerHidden : ''}`}>
        <div className={`container ${styles.inner}`}>
          {/* Logo */}
          <Link href="/" className={styles.logo}>
            <div className={styles.logoIcon}>
              <Image src="/logo.png" alt="EdgeTechBD Logo" width={38} height={38} className={styles.logoImage} />
            </div>
            <span className={styles.logoText}>
              Edge<span className={styles.logoAccent}>Tech</span>BD
            </span>
          </Link>

          {/* Phone search bar (between logo and menu button) */}
          <form onSubmit={handleSearch} className={styles.phoneSearch} role="search">
            <Search size={16} aria-hidden />
            <input
              type="search"
              placeholder={tr('Search')}
              value={searchQuery}
              onChange={e => { setSearchQuery(e.target.value); setSuggestOpen(true); }}
              onFocus={() => setSuggestOpen(true)}
              onBlur={() => setSuggestOpen(false)}
              aria-label={tr('Search products')}
            />
            {suggestOpen && <SearchSuggestions query={searchQuery} onSelect={closeSuggestions} />}
          </form>

          {/* Desktop Nav */}
          <nav className={styles.nav}>
            {visibleNavLinks.map(link => (
              <Link
                key={link.href}
                href={link.href}
                className={`${styles.navLink} ${pathname === link.href ? styles.active : ''} ${link.highlight ? styles.highlight : ''} ${link.packageLink ? styles.packagesLink : ''}`}
              >
                {link.label}
              </Link>
            ))}

            {/* Category Mega Menu */}
            <div
              ref={megaMenuRef}
              className={styles.megaMenuTrigger}
              onMouseEnter={handleMegaMenuEnter}
              onMouseLeave={handleMegaMenuLeave}
            >
              <button
                type="button"
                className={`${styles.navLink} ${styles.megaMenuBtn} ${megaMenuOpen === 'categories' ? styles.active : ''}`}
                onClick={toggleMegaMenu}
                aria-expanded={megaMenuOpen === 'categories'}
              >
                {t.categories} <ChevronDown size={14} className={`${styles.chevron} ${megaMenuOpen === 'categories' ? styles.chevronOpen : ''}`} />
              </button>
              {megaMenuOpen === 'categories' && categories.length > 0 && (
                <div className={styles.megaMenu}>
                  <div className={styles.megaMenuGrid}>
                    {orderedCategories.map(cat => {
                      const hasSub = Boolean(cat.subCategories && cat.subCategories.length > 0);
                      return (
                        <div
                          key={cat.id}
                          className={`${styles.megaMenuCategory} ${!hasSub ? styles.megaMenuCategoryEmpty : ''}`}
                        >
                          <Link
                            href={`/products?category=${encodeURIComponent(cat.slug || cat.name)}`}
                            className={`${styles.megaMenuTitle} ${!hasSub ? styles.megaMenuTitleEmpty : ''}`}
                            onClick={() => setMegaMenuOpen(null)}
                          >
                            <span>{tr(cat.name)}</span>
                          </Link>
                          {hasSub && (
                            <div className={styles.megaMenuSubList}>
                              {cat.subCategories!.map(sub => (
                                <Link
                                  key={sub.id}
                                  href={`/products?category=${encodeURIComponent(cat.slug || cat.name)}&subcategory=${encodeURIComponent(sub.slug || sub.name)}`}
                                  className={styles.megaMenuSub}
                                  onClick={() => setMegaMenuOpen(null)}
                                >
                                  {tr(sub.name)}
                                </Link>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                  <div className={styles.megaMenuFooter}>
                    <Link
                      href="/products"
                      className={styles.megaMenuAllLink}
                      onClick={() => setMegaMenuOpen(null)}
                    >
                      {tr('Browse all products')} <ArrowRight size={14} />
                    </Link>
                  </div>
                </div>
              )}
            </div>
          </nav>

          {/* Actions */}
          <div className={styles.actions}>
            <a className={`${styles.callLink} ${isAdmin ? styles.callIconOnly : ''}`} href="tel:+8801329661250" aria-label="Call EdgeTechBD at +880 1329-661250">
              <Phone size={18} />
              <span>+880 1329-661250</span>
            </a>
            {/* Search: always visible on tablets and computers */}
            <div className={styles.searchWrapper}>
              <form onSubmit={handleSearch} className={styles.searchForm} role="search">
                <input
                  type="search"
                  className={styles.searchInput}
                  placeholder={tr('Search')}
                  aria-label={tr('Search products')}
                  value={searchQuery}
                  onChange={e => { setSearchQuery(e.target.value); setSuggestOpen(true); }}
                  onFocus={() => setSuggestOpen(true)}
                  onBlur={() => setSuggestOpen(false)}
                />
                <button type="submit" className={styles.searchBtn} aria-label={tr('Search')}><Search size={16} /></button>
                {suggestOpen && <SearchSuggestions query={searchQuery} onSelect={closeSuggestions} />}
              </form>
            </div>

            {/* Cart */}
            <button onClick={toggleCart} className={`${styles.iconBtn} ${styles.cartBtn}`} aria-label="Cart">
              <ShoppingCart size={20} />
              {mounted && count() > 0 && <span className={styles.cartBadge}>{count()}</span>}
            </button>

            <button
              onClick={toggleTheme}
              className={`${styles.iconBtn} ${styles.themeBtn}`}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
              title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            >
              {theme === 'dark' ? <Sun size={19} /> : <Moon size={19} />}
            </button>

            {BANGLA_PUBLIC && <a href={otherLanguageUrl} className={`${styles.navLink} ${styles.desktopLanguage}`}>{locale === 'bn' ? 'English' : 'বাংলা'}</a>}

            {/* Auth */}
            {isAuthenticated ? (
              <div className={styles.userMenu} ref={userMenuRef}>
                <button className={styles.userBtn} onClick={() => setUserMenuOpen(o => !o)}>
                  <User size={18} />
                  <span>{user?.firstName}</span>
                  <ChevronDown size={14} />
                </button>
                {userMenuOpen && (
                  <div className={styles.userDropdown}>
                    <Link href="/account" className={styles.dropdownItem} onClick={() => setUserMenuOpen(false)}><User size={15} /> {tr('My account')}</Link>
                    <Link href="/account/orders" className={styles.dropdownItem} onClick={() => setUserMenuOpen(false)}><Package size={15} /> {tr('Orders')}</Link>
                    {isAdmin && (
                      <Link href="/admin" className={`${styles.dropdownItem} ${styles.adminItem}`} onClick={() => setUserMenuOpen(false)}><Shield size={15} /> {tr('Admin panel')}</Link>
                    )}
                    <button onClick={() => { logout(); setUserMenuOpen(false); }} className={`${styles.dropdownItem} ${styles.logoutItem}`}><LogOut size={15} /> {tr('Log out')}</button>
                  </div>
                )}
              </div>
            ) : (
              <div className={styles.userMenu} ref={userMenuRef} onMouseEnter={() => setUserMenuOpen(true)} onMouseLeave={() => setUserMenuOpen(false)}>
                {/* ponytail: click only opens; mouse-leave or a click outside closes, so hover-then-click never shuts it. */}
                <button
                  type="button"
                  className={`${styles.iconBtn} ${styles.themeBtn}`}
                  onClick={() => setUserMenuOpen(true)}
                  aria-label={tr('Account')}
                  aria-haspopup="menu"
                  aria-expanded={userMenuOpen}
                >
                  <User size={19} />
                </button>
                {userMenuOpen && (
                  <div className={styles.userDropdown}>
                    <Link href="/track-order" className={styles.dropdownItem} onClick={() => setUserMenuOpen(false)}><Truck size={15} /> {tr('Track order')}</Link>
                    <Link href="/auth/login" className={styles.dropdownItem} onClick={() => setUserMenuOpen(false)}><LogIn size={15} /> {tr('Log in or register')}</Link>
                  </div>
                )}
              </div>
            )}

            {/* Mobile menu toggle */}
            <button
              className={styles.mobileMenuBtn}
              onClick={() => setMenuOpen(!menuOpen)}
              aria-expanded={menuOpen}
              aria-label={tr(menuOpen ? 'Close navigation menu' : 'Open navigation menu')}
            >
              {menuOpen ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>
        </div>

        {/* Mobile Menu */}
        {menuOpen && (
          <div className={styles.mobileMenu}>
            <form onSubmit={handleSearch} className={styles.mobileSearch}>
              <input
                className={styles.searchInput}
                placeholder={t.search}
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
              />
              <button type="submit"><Search size={16} /></button>
            </form>
            {navLinks.map(link => (
              <Link key={link.href} href={link.href} className={`${styles.mobileNavLink} ${link.packageLink ? styles.mobilePackagesLink : ''}`} onClick={() => setMenuOpen(false)}>
                {link.label}
              </Link>
            ))}
            <div className={styles.mobileCategorySection}>
              <span className={styles.mobileCategoryHeader}>{t.categories}</span>
              {orderedCategories.map(cat => {
                const hasSub = Boolean(cat.subCategories && cat.subCategories.length > 0);
                const isExpanded = expandedMobileCategories.includes(cat.id);

                return (
                  <div key={cat.id} className={styles.mobileCategoryItem}>
                    <div className={styles.mobileCategoryRow}>
                      <Link
                        href={`/products?category=${encodeURIComponent(cat.slug || cat.name)}`}
                        className={styles.mobileCategoryTitleLink}
                        onClick={() => setMenuOpen(false)}
                      >
                        {tr(cat.name)}
                      </Link>
                      {hasSub && (
                        <button
                          type="button"
                          className={styles.mobileCategoryExpandBtn}
                          onClick={() => toggleMobileCategory(cat.id)}
                          aria-expanded={isExpanded}
                          aria-label={`Toggle ${cat.name} subcategories`}
                        >
                          <ChevronDown
                            size={24}
                            className={`${styles.mobileChevron} ${isExpanded ? styles.mobileChevronOpen : ''}`}
                          />
                        </button>
                      )}
                    </div>
                    {hasSub && isExpanded && (
                      <div className={styles.mobileSubList}>
                        {cat.subCategories!.map(sub => (
                          <Link
                            key={sub.id}
                            href={`/products?category=${encodeURIComponent(cat.slug || cat.name)}&subcategory=${encodeURIComponent(sub.slug || sub.name)}`}
                            className={styles.mobileSubNavLink}
                            onClick={() => setMenuOpen(false)}
                          >
                            ↳ {tr(sub.name)}
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            <div className={styles.mobileAccountSection}>
            <Link href="/track-order" className={styles.mobileNavLink} onClick={() => setMenuOpen(false)}>{tr('Track order')}</Link>
            {isAuthenticated ? (
              <>
                <Link href="/account" className={styles.mobileNavLink} onClick={() => setMenuOpen(false)}>{tr('My account')}</Link>
                {isAdmin && <Link href="/admin" className={styles.mobileNavLink} onClick={() => setMenuOpen(false)}>{tr('Admin panel')}</Link>}
                <button type="button" onClick={toggleTheme} className={`${styles.mobileNavLink} ${styles.mobileTheme}`}>
                  {theme === 'dark' ? tr('Light mode') : tr('Dark mode')}
                </button>
                <button onClick={() => { logout(); setMenuOpen(false); }} className={styles.mobileNavLink}>{tr('Log out')}</button>
              </>
            ) : (
              <>
                <button type="button" onClick={toggleTheme} className={`${styles.mobileNavLink} ${styles.mobileTheme}`}>
                  {theme === 'dark' ? tr('Light mode') : tr('Dark mode')}
                </button>
                <Link href="/auth/login" className={styles.mobileNavLink} onClick={() => setMenuOpen(false)}>{tr('Log in or register')}</Link>
              </>
            )}
            </div>
            {BANGLA_PUBLIC && (
              <div className={styles.mobileMenuTools}>
                <a href={otherLanguageUrl} className={styles.mobileNavLink}><Languages size={18} aria-hidden /> {locale === 'bn' ? 'English' : 'বাংলা'}</a>
              </div>
            )}
          </div>
        )}
      </header>

      {/* Phone bottom menu */}
      <nav className={`${styles.bottomNav} ${barsHidden && !menuOpen ? styles.bottomNavHidden : ''}`} aria-label={tr('Quick navigation')} data-hide-with-buy-bar>
        <Link href="/" className={`${styles.bottomNavItem} ${pathname === '/' ? styles.bottomNavActive : ''}`} onClick={() => setMenuOpen(false)}>
          <Home size={20} /><span>{t.home}</span>
        </Link>
        <button
          type="button"
          onClick={() => setCategorySheetOpen(true)}
          className={`${styles.bottomNavItem} ${pathname === '/products' ? styles.bottomNavActive : ''}`}
        >
          <LayoutGrid size={20} /><span>{t.categories}</span>
        </button>
        <a href={whatsAppUrl} target="_blank" rel="noopener noreferrer" className={styles.bottomNavItem}>
          <MessageCircle size={20} /><span>WhatsApp</span>
        </a>
        <button type="button" onClick={toggleTheme} className={styles.bottomNavItem} aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}>
          {theme === 'dark' ? <Sun size={20} /> : <Moon size={20} />}<span>{theme === 'dark' ? t.light : t.dark}</span>
        </button>
        <Link
          href={isAuthenticated ? '/account' : '/auth/login'}
          className={`${styles.bottomNavItem} ${pathname.startsWith('/account') || pathname.startsWith('/auth') ? styles.bottomNavActive : ''}`}
          onClick={() => setMenuOpen(false)}
        >
          <User size={20} /><span>{t.account}</span>
        </Link>
      </nav>

      {categorySheetOpen && (
        <Sheet title={t.categories} onClose={() => setCategorySheetOpen(false)}>
          <ul className={styles.sheetCategories}>
            {orderedCategories.filter(hasProducts).map(cat => (
              <li key={cat.id}>
                <Link href={`/products?category=${encodeURIComponent(cat.slug || cat.name)}`} onClick={() => setCategorySheetOpen(false)}>{tr(cat.name)}</Link>
                {(cat.subCategories ?? []).filter(hasProducts).map(sub => (
                  <Link
                    key={sub.id}
                    href={`/products?category=${encodeURIComponent(cat.slug || cat.name)}&subcategory=${encodeURIComponent(sub.slug || sub.name)}`}
                    className={styles.sheetSubcategory}
                    onClick={() => setCategorySheetOpen(false)}
                  >
                    {tr(sub.name)}
                  </Link>
                ))}
              </li>
            ))}
            <li><Link href="/packages" onClick={() => setCategorySheetOpen(false)}>{t.packages}</Link></li>
            <li><Link href="/products" onClick={() => setCategorySheetOpen(false)}>{t.products}</Link></li>
          </ul>
        </Sheet>
      )}

      {/* Spacer */}
      <div style={{ height: '72px' }} />
    </>
  );
}
