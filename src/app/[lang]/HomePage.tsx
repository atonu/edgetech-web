'use client';
import { useState, useEffect, useCallback, useRef } from 'react';
import Image from 'next/image';
import Link from '@/i18n/Link';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronRight, ChevronLeft, Shield, Monitor, Package, ArrowRight, Zap, Star, Clock, ShieldCheck, UserRoundCog, CreditCard, Headset, HardDrive, Boxes } from 'lucide-react';
import ProductCard from '@/components/products/ProductCard';
import ProductCardSkeleton from '@/components/products/ProductCardSkeleton';
import PackageProductCard from '@/components/products/PackageProductCard';
import PackageShowcaseCard from '@/components/products/PackageShowcaseCard';
import { BrandDto, CategoryDto, HappyCustomerDto, HeroCarouselDto, HomeGroupsResponse, PackageDto, ProductListDto, brandsApi, categoriesApi, happyCustomersApi, heroCarouselApi, packagesApi, productGroupsApi, productsApi } from '@/lib/api';
import { Skeleton } from '@/components/ui/Skeleton';
import HeroCarouselSettings from '@/components/home/HeroCarouselSettings';
import HomeInfiniteBanner from '@/components/home/HomeInfiniteBanner';
import { getImageUrl } from '@/lib/imageUrl';
import { useSwipe } from '@/lib/useSwipe';
import {
  IpCameraCategoryIcon,
  CcCameraCategoryIcon,
  NvrDvrCategoryIcon,
  NetworkingCategoryIcon,
  MonitorCategoryIcon,
  AccessoriesCategoryIcon,
} from '@/components/home/CategoryIcons';
import styles from './page.module.css';

// Shown until the carousel settings load (and if the API is unreachable), so the
// hero never renders empty. Admins manage the live slides from the settings modal.
const fallbackCarousel: HeroCarouselDto = {
  autoplayMs: 6000,
  flashSaleEnabled: false,
  slides: [
    {
      title: 'Secure Your World\nWith Smart Surveillance',
      subtitle: 'Professional-grade CCTV systems trusted by thousands across Bangladesh',
      cta: 'Shop CCTV Cameras',
      ctaLink: '/products?category=analog-cameras',
      imageUrl: '/1.png',
      order: 0,
    },
    {
      title: 'Build Your Custom\nSolution',
      subtitle: 'Configure your perfect surveillance and IT setup with our interactive solution builder',
      cta: 'Build Your Solution',
      ctaLink: '/package-builder',
      imageUrl: '/2.png',
      order: 1,
    },
    {
      title: 'Enterprise Networking\nSolutions',
      subtitle: 'Switches, routers, and complete networking infrastructure for any scale',
      cta: 'Explore Networking',
      ctaLink: '/products?category=networking',
      imageUrl: '/3.png',
      order: 2,
    },
    {
      title: 'Complete Office\nInfrastructure Stack',
      subtitle: 'Servers, network switches, storage, and deployment-ready enterprise equipment',
      cta: 'Shop Infrastructure',
      ctaLink: '/products?category=storage',
      imageUrl: '/4.png',
      order: 3,
    },
  ],
};

const heroSlideVariants = {
  enter: (direction: number) => ({ x: `${direction * 100}%` }),
  center: { x: '0%' },
  exit: (direction: number) => ({ x: `${direction * -100}%` }),
};

// Icon and colour per category slug, in display order. Only categories that have products are shown.
const categoryStyles: { slug: string; icon: React.ElementType; color: string }[] = [
  { slug: 'portable-wifi-cameras', icon: IpCameraCategoryIcon, color: '#00c8e0' },
  { slug: 'ip-cameras', icon: IpCameraCategoryIcon, color: '#00c8e0' },
  { slug: 'analog-cameras', icon: CcCameraCategoryIcon, color: '#f5a623' },
  { slug: 'dvr-nvr', icon: NvrDvrCategoryIcon, color: '#22c55e' },
  { slug: 'networking', icon: NetworkingCategoryIcon, color: '#3b82f6' },
  { slug: 'monitor', icon: MonitorCategoryIcon, color: '#a855f7' },
  { slug: 'storage', icon: HardDrive, color: '#6366f1' },
  { slug: 'accessories', icon: AccessoriesCategoryIcon, color: '#ef4444' },
];

/** Homepage tiles: known categories first, then any other top-level category that has products. */
function categoryTiles(roots: CategoryDto[]) {
  const flat = roots.flatMap(root => [root, ...(root.subCategories ?? [])]);
  const hasProducts = (c?: CategoryDto) => !!c && (c.productCount ?? 1) > 0; // an older API sends no count: show it
  const known = categoryStyles.flatMap(({ slug, icon, color }) => {
    const match = flat.find(c => c.slug === slug);
    return match && hasProducts(match) ? [{ slug, name: match.name, icon, color }] : [];
  });
  const styled = new Set(categoryStyles.map(c => c.slug));
  const others = roots
    .filter(root => root.slug && hasProducts(root) && ![root, ...(root.subCategories ?? [])].some(c => styled.has(c.slug ?? '')))
    .map(root => ({ slug: root.slug!, name: root.name, icon: Boxes as React.ElementType, color: '#64748b' }));
  return [...known, ...others];
}

const brandLogos = [
  { name: 'Hikvision', slug: 'hikvision', logo: '/brand/hikvision.jpg' },
  { name: 'Dahua', slug: 'dahua', logo: '/brand/dahua.jpg' },
  { name: 'TP-Link', slug: 'tp-link', logo: '/brand/tp-link.png' },
  { name: 'Imou', slug: 'imou', logo: '/brand/imou.png' },
  { name: 'ZKTeco', slug: 'zkteco', logo: '/brand/zkteco.png' },
  { name: 'Ruijie', slug: 'ruijie', logo: '/brand/ruijie.png' },
  { name: 'Seagate', slug: 'seagate', logo: '/brand/seagate.png' },
  { name: 'Dell', slug: 'dell', logo: '/brand/dell.png' },
  { name: 'APC', slug: 'apc', logo: '/brand/apc.png' },
];

/** Data loaded on the server. A null part could not be loaded and is fetched in the browser. */
export interface HomeData {
  carousel: HeroCarouselDto | null;
  products: ProductListDto[] | null;
  groups: HomeGroupsResponse | null;
  packages: PackageDto[] | null;
  customers: HappyCustomerDto[] | null;
  categories: CategoryDto[] | null;
  brands: BrandDto[] | null;
}

const featuredPackages = (packages: PackageDto[] | null) => (packages ?? []).filter(pkg => pkg.isActive && pkg.isFeatured);
const stockedBrands = (brands: BrandDto[] | null) => (brands ?? []).filter(b => (b.productCount ?? 1) > 0);

export default function HomePage({ initial }: { initial: HomeData }) {
  const [currentSlide, setCurrentSlide] = useState(0);
  const [slideDirection, setSlideDirection] = useState(1);
  const [carousel, setCarousel] = useState<HeroCarouselDto>(initial.carousel?.slides?.length ? initial.carousel : fallbackCarousel);
  const [flashSaleEnabled, setFlashSaleEnabled] = useState(initial.carousel?.flashSaleEnabled === true);
  const [products, setProducts] = useState<ProductListDto[]>(initial.products ?? []);
  const [happyCustomers, setHappyCustomers] = useState<HappyCustomerDto[]>(initial.customers ?? []);
  const [homeGroups, setHomeGroups] = useState<HomeGroupsResponse | null>(initial.groups);
  const [packages, setPackages] = useState<PackageDto[]>(featuredPackages(initial.packages));
  const [productsLoading, setProductsLoading] = useState(!initial.products);
  const [categories, setCategories] = useState<CategoryDto[] | null>(initial.categories);
  const [brands, setBrands] = useState<BrandDto[]>(stockedBrands(initial.brands));
  const [customerScrollDuration, setCustomerScrollDuration] = useState(30);
  const brandScrollRef = useRef<HTMLDivElement>(null);
  const customerScrollRef = useRef<HTMLDivElement>(null);

  // Slide count, indicators and autoplay speed all follow the admin-managed settings.
  const heroSlides = carousel.slides;
  const slideCount = heroSlides.length;

  // Load the admin-managed carousel; the fallback stays on screen if this fails.
  useEffect(() => {
    heroCarouselApi.get()
      .then(res => {
        if (res.data?.slides?.length) setCarousel(res.data);
        setFlashSaleEnabled(res.data?.flashSaleEnabled === true);
      })
      .catch(() => { /* keep fallback slides and leave sale hidden until settings load */ });
  }, []);

  // Auto-advance hero carousel
  useEffect(() => {
    if (slideCount < 2) return;
    const timer = setInterval(() => {
      setSlideDirection(1);
      setCurrentSlide(prev => (prev + 1) % slideCount);
    }, carousel.autoplayMs || 6000);
    return () => clearInterval(timer);
  }, [slideCount, carousel.autoplayMs, currentSlide]); // currentSlide: restart the timer after a swipe or dot tap

  useEffect(() => {
    const brandScroll = brandScrollRef.current;
    const customerScroll = customerScrollRef.current;
    if (!brandScroll || !customerScroll) return;

    const updateCustomerScrollDuration = () => {
      const brandWidth = brandScroll.getBoundingClientRect().width;
      const customerWidth = customerScroll.getBoundingClientRect().width;
      if (brandWidth > 0 && customerWidth > 0) {
        setCustomerScrollDuration(30 * customerWidth / brandWidth);
      }
    };

    updateCustomerScrollDuration();
    const resizeObserver = new ResizeObserver(updateCustomerScrollDuration);
    resizeObserver.observe(brandScroll);
    resizeObserver.observe(customerScroll);
    return () => resizeObserver.disconnect();
  }, [happyCustomers.length, brands.length]);

  // The server copy can be a minute or more old, so prices are refreshed once the page is open.
  useEffect(() => {
    Promise.allSettled([
      productsApi.getAll({ sort: 'newest', page: 1, pageSize: 100 }),
      productGroupsApi.getHome(),
      packagesApi.getAll(),
      happyCustomersApi.get(),
      categoriesApi.getAll(),
      brandsApi.getAll(),
    ]).then(([featuredResult, groupsResult, packagesResult, customersResult, categoriesResult, brandsResult]) => {
      setCategories(current => (categoriesResult.status === 'fulfilled' ? categoriesResult.value.data : current ?? []));
      if (brandsResult.status === 'fulfilled') setBrands(stockedBrands(brandsResult.value.data));
      if (featuredResult.status === 'fulfilled') setProducts(featuredResult.value.data.items);
      if (groupsResult.status === 'fulfilled') setHomeGroups(groupsResult.value.data);
      if (packagesResult.status === 'fulfilled') {
        setPackages(featuredPackages(packagesResult.value.data));
      }
      if (customersResult.status === 'fulfilled') setHappyCustomers(customersResult.value.data);
      setProductsLoading(false);
    });
  }, []);

  const nextSlide = useCallback(() => {
    setSlideDirection(1);
    setCurrentSlide(p => (p + 1) % slideCount);
  }, [slideCount]);

  const prevSlide = useCallback(() => {
    setSlideDirection(-1);
    setCurrentSlide(p => (p - 1 + slideCount) % slideCount);
  }, [slideCount]);

  const heroSwipe = useSwipe(prevSlide, nextSlide);

  // An admin removing slides can leave the index past the end.
  const activeIndex = slideCount > 0 ? Math.min(currentSlide, slideCount - 1) : 0;
  const activeSlide = heroSlides[activeIndex];

  const latestProducts = products;
  const fillFromLatest = (items: ProductListDto[] | undefined, limit: number) => {
    const result = (items ?? []).slice(0, limit);
    const selectedIds = new Set(result.map(product => product.id));
    for (const product of latestProducts) {
      if (result.length >= limit) break;
      if (!selectedIds.has(product.id)) {
        result.push(product);
        selectedIds.add(product.id);
      }
    }
    return result;
  };
  const featuredRow2 = fillFromLatest(homeGroups?.mostPopular, 5);
  const isDiscounted = (p: ProductListDto) => !!p.discountPrice && p.discountPrice < p.price;
  const hotDealProducts = latestProducts.filter(isDiscounted).slice(0, 2);
  const tiles = categoryTiles(categories ?? []);
  // Repeat a short brand list so the scrolling row always fills the screen.
  const brandRow = brands.length ? Array.from({ length: Math.ceil(8 / brands.length) }).flatMap(() => brands) : [];
  const newArrivals = fillFromLatest(homeGroups?.newArrivals, 5);
  const bestSellingPackages = (homeGroups?.bestSellingPackages ?? []).slice(0, 5);
  const bestSellingProducts = fillFromLatest(homeGroups?.bestSellingProducts, 5 - bestSellingPackages.length);

  return (
    <div className={styles.home}>
      {/* ===== HERO SECTION ===== */}
      <section className={styles.hero}>
        <div className={styles.heroBackground}>
          <div className={styles.heroGrid} />
          <div className={styles.heroOrb1} />
          <div className={styles.heroOrb2} />
        </div>

        <div className={`container ${styles.heroContent}`}>
          <div className={styles.heroMain}>
            <div className={styles.heroBanner} {...heroSwipe}>
              <HeroCarouselSettings
                carousel={carousel}
                onSaved={updated => {
                  setCarousel(updated);
                  setFlashSaleEnabled(updated.flashSaleEnabled ?? true);
                }}
              />
              <AnimatePresence initial={false} custom={slideDirection}>
                <motion.div
                  key={`slide-${activeIndex}`}
                  className={styles.heroSlide}
                  custom={slideDirection}
                  variants={heroSlideVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={{ duration: 0.6, ease: 'easeInOut' }}
                >
                  {activeSlide?.imageUrl && (
                    <Image
                      src={activeSlide.imageUrl}
                      alt={`Hero slide ${activeIndex + 1}`}
                      fill
                      priority={activeIndex === 0}
                      sizes="(max-width: 900px) 100vw, 70vw"
                      className={styles.heroSlideImage}
                    />
                  )}
                  <div className={styles.heroImageMask} />

                  <div className={styles.heroSlideContent}>
                    <div className={styles.heroText}>
                      <h1 className={styles.heroTitle}>
                        {(activeSlide?.title ?? '').split('\n').map((line, i) => (
                          <span key={i}>
                            {i === 1 ? <span className="gradient-text">{line}</span> : line}
                            {i === 0 && <br />}
                          </span>
                        ))}
                      </h1>
                      {/* <p className={styles.heroSubtitle}>{activeSlide?.subtitle}</p> */}
                    </div>
                  </div>
                  {/* The whole slide opens its navigation link. */}
                  {activeSlide?.ctaLink && (
                    <Link
                      href={activeSlide.ctaLink}
                      className={styles.heroSlideLink}
                      aria-label={activeSlide.title?.replace('\n', ' ') || `Slide ${activeIndex + 1}`}
                    />
                  )}
                </motion.div>
              </AnimatePresence>

              {/* Hero Nav — one dot per configured slide */}
              {slideCount > 1 && (
                <div className={styles.heroNav}>
                  <button className={styles.heroArrow} onClick={prevSlide} aria-label="Previous slide"><ChevronLeft size={20} /></button>
                  <div className={styles.heroDots}>
                    {heroSlides.map((slide, i) => (
                      <button
                        key={slide.id ?? i}
                        className={`${styles.heroDot} ${i === activeIndex ? styles.heroDotActive : ''}`}
                        aria-label={`Go to slide ${i + 1}`}
                        onClick={() => {
                          if (i === activeIndex) return;
                          setSlideDirection(i > activeIndex ? 1 : -1);
                          setCurrentSlide(i);
                        }}
                      />
                    ))}
                  </div>
                  <button className={styles.heroArrow} onClick={nextSlide} aria-label="Next slide"><ChevronRight size={20} /></button>
                </div>
              )}
            </div>

            <aside className={styles.hotDealsPanel}>
              <span className="section-label">Browse by Category</span>
              <h3>HOT DEAL OF THE DAY</h3>
              <br />

              <div className={styles.hotDealsList}>
                {productsLoading ? (
                  Array.from({ length: 2 }).map((_, i) => (
                    <div key={`hot-skeleton-${i}`} className={styles.hotDealCardWrap}>
                      <ProductCardSkeleton />
                    </div>
                  ))
                ) : (
                  hotDealProducts.map((product, index) => (
                    <div key={`hot-${product.id}`} className={styles.hotDealCardWrap}>
                      <ProductCard product={product} index={index} />
                    </div>
                  ))
                )}
              </div>
              <Link href="/products?sale=true" className={styles.hotDealsViewAll}>
                View All <ChevronRight size={16} />
              </Link>
            </aside>
          </div>
        </div>

        {/* Customer assurance cards */}
        <div className={styles.statsBar}>
          <div className="container">
            <div className={styles.stats}>
              <div className={styles.stat}>
                <ShieldCheck size={28} aria-hidden="true" />
                <div>
                  <strong>Authentic Products</strong>
                  <span>100% genuine products</span>
                </div>
              </div>
              <div className={styles.stat}>
                <UserRoundCog size={28} aria-hidden="true" />
                <div>
                  <strong>Expert Engineers</strong>
                  <span>Professional technical guidance</span>
                </div>
              </div>
              <div className={styles.stat}>
                <CreditCard size={28} aria-hidden="true" />
                <div>
                  <strong>36 Months EMI</strong>
                  <span>0% EMI for up to 36 months</span>
                </div>
              </div>
              <div className={styles.stat}>
                <Headset size={28} aria-hidden="true" />
                <div>
                  <strong>Online Support</strong>
                  <span>Technical and software assistance</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Infinite Continuous Scrolling Announcement Banner */}
      <HomeInfiniteBanner />

      <div className={styles.homeDiscovery}>
        {/* ===== CATEGORIES GRID ===== */}
        <section className={`${styles.section} ${styles.homeCategories}`}>
          <div className="container">
            <div className="section-header">
              <div>
                <span className="section-label">Browse by Category</span>
                <h2>Find What You Need</h2>
              </div>
              <Link href="/products" className="btn btn-ghost btn-sm">
                View All <ChevronRight size={16} />
              </Link>
            </div>
            <div className={styles.categoryGrid}>
              {categories === null && Array.from({ length: 6 }).map((_, i) => <Skeleton key={`cat-skeleton-${i}`} height="150px" radius="var(--radius-lg)" />)}
              {tiles.map(cat => (
                <div key={cat.slug}>
                  <Link
                    href={`/products?category=${cat.slug}`}
                    className={styles.categoryCard}
                    style={{
                      '--category-color': cat.color,
                      '--category-glow': `${cat.color}35`,
                      '--category-bg': `${cat.color}10`,
                      '--category-border': `${cat.color}25`,
                      '--category-bg-hover': `${cat.color}18`,
                    } as React.CSSProperties}
                  >
                    <div className={styles.categoryIconWrap}>
                      <cat.icon size={52} className={styles.categorySvg} />
                    </div>
                    <span className={styles.categoryName}>{cat.name}</span>
                    <ChevronRight size={15} className={styles.categoryArrow} />
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ===== EDGETECH CCTV PACKAGES ===== */}
        <section className={`${styles.section} ${styles.homePackages}`}>
          <div className="container">
            <div className="section-header">
              <div>
                <span className="section-label"><Package size={14} /> Ready-Made Security Bundles</span>
                <h2>EdgeTechBD CCTV Packages</h2>
              </div>
              <Link href="/packages" className="btn btn-ghost btn-sm">
                View All <ChevronRight size={16} />
              </Link>
            </div>
            <div className={styles.packageShowcaseGrid}>
              {productsLoading
                ? Array.from({ length: 3 }).map((_, i) => <ProductCardSkeleton key={`pkg-showcase-skeleton-${i}`} />)
                : packages.length > 0
                  ? packages.slice(0, 6).map(pkg => <PackageShowcaseCard key={`showcase-${pkg.id}`} pkg={pkg} />)
                  : <p className={styles.packageEmpty}>No ready-made packages are available right now.</p>}
            </div>
          </div>
        </section>

        {/* ===== FEATURED PRODUCTS ROW 1 ===== */}
        <section className={`${styles.section} ${styles.homeBestSellers}`}>
          <div className="container">
            <div className="section-header">
              <div>
                <span className="section-label"><Zap size={14} /> Featured Products</span>
                <h2>Bestselling Security Solutions</h2>
              </div>
              <Link href="/products?featured=true" className="btn btn-ghost btn-sm">
                View All <ChevronRight size={16} />
              </Link>
            </div>
            <div className="grid-5">
              {productsLoading
                ? Array.from({ length: 5 }).map((_, i) => <ProductCardSkeleton key={`row1-skeleton-${i}`} />)
                : [
                  ...bestSellingPackages.map(pkg => <PackageProductCard key={`bs-pkg-${pkg.id}`} pkg={pkg} />),
                  ...bestSellingProducts.map((p, i) => <ProductCard key={p.id} product={p} index={bestSellingPackages.length + i} />),
                ]}
            </div>
          </div>
        </section>
      </div>

      {/* ===== HOT DEAL BANNER ===== */}
      {flashSaleEnabled && <section className={styles.hotDeal}>
        <div className={styles.hotDealBg} />
        <div className={`container ${styles.hotDealContent}`}>
          <motion.div
            initial={{ opacity: 0, x: -40 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            className={styles.hotDealText}
          >
            <span className="badge badge-warning" style={{ fontSize: '0.8rem', padding: '5px 14px' }}>
              <Clock size={12} /> Special Offer
            </span>
            <h2>Flash Sale</h2>
            <p className="text-muted">Selected cameras and accessories at reduced prices.</p>
            <Link href="/products?sale=true" className="btn btn-primary btn-lg" style={{ marginTop: 16 }}>
              Shop the Sale <ArrowRight size={18} />
            </Link>
          </motion.div>
        </div>
      </section>}

      {/* ===== FEATURED PRODUCTS ROW 2 ===== */}
      <section className={styles.section}>
        <div className="container">
          <div className="section-header">
            <div>
              <span className="section-label"><Star size={14} /> Top Picks</span>
              <h2>Most Popular This Week</h2>
            </div>
          </div>
          <div className="grid-5">
            {productsLoading
              ? Array.from({ length: 5 }).map((_, i) => <ProductCardSkeleton key={`row2-skeleton-${i}`} />)
              : featuredRow2.map((p, i) => <ProductCard key={p.id} product={p} index={i} />)}
          </div>
        </div>
      </section>

      {/* ===== HAPPY CUSTOMERS ===== */}
      {happyCustomers.length > 0 && (
        <section className={styles.section}>
          <div className="container">
            <div className="section-header" style={{ justifyContent: 'center' }}>
              <div className="text-center">
                <span className="section-label" style={{ justifyContent: 'center' }}>Customer Stories</span>
                <h2>Happy Customers</h2>
              </div>
            </div>
            <div className={styles.brandTrack}>
              <div
                ref={customerScrollRef}
                className={styles.customerScroll}
                style={{ animationDuration: `${customerScrollDuration}s` }}
              >
                {[...happyCustomers, ...happyCustomers].map((customer, index) => (
                  <div key={`${customer.id}-${index}`} className={styles.customerCard}>
                    <div className={styles.customerImageWrap}>
                      <Image
                        src={getImageUrl(customer.imageUrl)!}
                        alt={customer.name}
                        fill
                        sizes="96px"
                        className={styles.customerImage}
                      />
                    </div>
                    <span className={styles.brandName}>{customer.name}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ===== BRAND CAROUSEL ===== */}
      {brandRow.length > 0 && <section className={styles.section}>
        <div className="container">
          <div className="section-header" style={{ justifyContent: 'center' }}>
            <div className="text-center">
              <span className="section-label" style={{ justifyContent: 'center' }}>Trusted Partners</span>
              <h2>Our Premium Brands</h2>
            </div>
          </div>
          <div className={styles.brandTrack}>
            <div ref={brandScrollRef} className={styles.brandScroll}>
              {[...brandRow, ...brandRow].map((b, i) => {
                const logo = brandLogos.find(l => l.slug === b.slug)?.logo ?? getImageUrl(b.logoUrl);
                return (
                  <Link key={`${b.slug}-${i}`} href={`/products?brand=${b.slug}`} className={styles.brandCard}>
                    <div className={styles.brandLogoWrap}>
                      {logo
                        ? <Image src={logo} alt={`${b.name} logo`} fill sizes="160px" className={styles.brandLogo} unoptimized={logo.startsWith('http')} />
                        : <strong style={{ color: '#0f172a' }}>{b.name}</strong>}
                    </div>
                    <span className={styles.brandName}>{b.name}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      </section>}

      {/* ===== BUILD YOUR SOLUTION CTA ===== */}
      <section className={styles.builderCta}>
        <div className={styles.builderBg} />
        <div className={`container ${styles.builderContent}`}>
          <motion.div
            initial={{ opacity: 0, y: 40 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className={styles.builderText}
          >
            <span className="badge badge-primary" style={{ fontSize: '0.85rem', padding: '6px 16px' }}>
              <Package size={14} /> Interactive Tool
            </span>
            <h2>Build Your Solution</h2>
            <p>Configure your perfect surveillance and security system. Choose cameras, DVR/NVR, storage, cables, and accessories — all in one interactive builder.</p>
            <div className={styles.builderFeatures}>
              <div className={styles.builderFeature}>
                <Shield size={16} /> Select Components
              </div>
              <div className={styles.builderFeature}>
                <Monitor size={16} /> Live Price Total
              </div>
              <div className={styles.builderFeature}>
                <Package size={16} /> One-Click Cart Add
              </div>
            </div>
            <Link href="/package-builder" className="btn btn-primary btn-lg" style={{ marginTop: 8 }}>
              Build Your Solution <ArrowRight size={18} />
            </Link>
          </motion.div>
        </div>
      </section>

      {/* ===== MOBILE HOT DEALS (Shown only on phone, just above New Arrivals) ===== */}
      {flashSaleEnabled && <section className={styles.mobileHotDealsSection}>
        <div className="container">
          <div className="section-header">
            <div>
              <span className="section-label"><Clock size={14} /> Limited Time</span>
              <h2>Hot Deals of the Day</h2>
            </div>
            <Link href="/products?sale=true" className="btn btn-ghost btn-sm">
              View All <ChevronRight size={16} />
            </Link>
          </div>
          <div className="grid-5">
            {productsLoading ? (
              Array.from({ length: 2 }).map((_, i) => <ProductCardSkeleton key={`hot-m-skeleton-${i}`} />)
            ) : (
              hotDealProducts.map((product, index) => (
                <ProductCard key={`hot-m-${product.id}`} product={product} index={index} />
              ))
            )}
          </div>
        </div>
      </section>}

      {/* ===== NEW ARRIVALS ===== */}
      <section className={styles.section}>
        <div className="container">
          <div className="section-header">
            <div>
              <span className="section-label">Just In</span>
              <h2>New Arrivals</h2>
            </div>
            <Link href="/products?sort=newest" className="btn btn-ghost btn-sm">
              View All <ChevronRight size={16} />
            </Link>
          </div>
          <div className="grid-5">
            {productsLoading
              ? Array.from({ length: 5 }).map((_, i) => <ProductCardSkeleton key={`new-skeleton-${i}`} />)
              : newArrivals.map((p, i) => <ProductCard key={`new-${p.id}`} product={p} index={i} />)}
          </div>
        </div>
      </section>
    </div>
  );
}
