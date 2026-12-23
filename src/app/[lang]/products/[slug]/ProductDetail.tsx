'use client';
import { useState, useEffect } from 'react';
import Image from 'next/image';
import Link from '@/i18n/Link';
import { useRouter } from '@/i18n/navigation';
import { ShoppingCart, Star, ChevronRight, Minus, Plus, Zap, ShieldCheck, Truck, RefreshCw, Check, Phone } from 'lucide-react';
import { useLocale, useT, useTr } from '@/i18n/LocaleProvider';
import { localizePath } from '@/i18n/config';
import { useWhatsAppMessage } from '@/store/useWhatsAppStore';
import { useCartStore } from '@/store/useCartStore';
import { useAuthStore } from '@/store/useAuthStore';
import { DeliveryRates, ProductDto, ProductListDto, ReviewDto, productsApi, PolicyPageDto, reviewsApi, productAvailability } from '@/lib/api';
import ProductCard from '@/components/products/ProductCard';
import ProductBannerSection from '@/components/products/ProductBannerSection';
import { Skeleton } from '@/components/ui/Skeleton';
import RichTextContent from '@/components/ui/RichTextContent';
import { getImageUrl } from '@/lib/imageUrl';
import { useDeliveryRates } from '@/hooks/useDeliveryRates';
import { formatTaka } from '@/lib/money';
import { absoluteUrl, productPath } from '@/lib/seo';
import { productWarranty } from '@/lib/warranty';
import { trackViewItem } from '@/lib/gtm';
import toast from 'react-hot-toast';
import { useSwipe } from '@/lib/useSwipe';
import styles from './detail.module.css';

const RATING_LABELS: Record<number, string> = {
  1: '1 Star - Poor',
  2: '2 Stars - Fair',
  3: '3 Stars - Good',
  4: '4 Stars - Very Good',
  5: '5 Stars - Excellent',
};

interface Props {
  slug: string;
  /** Loaded on the server. Null when the API could not be reached, then the browser loads it. */
  initial: ProductDto | null;
  initialRelated: ProductListDto[];
  notices: PolicyPageDto | null;
  initialRates: DeliveryRates | null;
}

export default function ProductDetail({ slug, initial, initialRelated, notices, initialRates }: Props) {
  const tr = useTr();
  const loadedRates = useDeliveryRates();
  const rates = loadedRates ?? initialRates;
  const router = useRouter();
  const locale = useLocale();
  const messages = useT();
  const t = messages.product;
  const [product, setProduct] = useState<ProductDto | null>(initial);
  const [notFound, setNotFound] = useState(false);
  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [activeTab, setActiveTab] = useState<'description' | 'specs' | 'reviews'>('description');
  const [related, setRelated] = useState<ProductListDto[]>(initialRelated.filter(p => p.id !== initial?.id).slice(0, 5));
  const { addItem, orderItem, count } = useCartStore();
  const [mounted, setMounted] = useState(false);
  const { isAuthenticated } = useAuthStore();

  const [reviews, setReviews] = useState<ReviewDto[]>([]);
  const [loadingReviews, setLoadingReviews] = useState(false);
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewRating, setReviewRating] = useState(5);
  const [hoverRating, setHoverRating] = useState<number | null>(null);
  const [reviewComment, setReviewComment] = useState('');

  // The cart lives in the browser, so its count is only known after the page opens.
  useEffect(() => setMounted(true), []);

  // Refresh the server copy, so the price and stock are current.
  useEffect(() => {
    productsApi.getBySlug(slug).then(res => {
      setProduct(res.data);
      trackViewItem(res.data);
      productsApi.getAll({ category: res.data.categorySlug, pageSize: 6 })
        .then(r => setRelated(r.data.items.filter(p => p.id !== res.data.id).slice(0, 5)))
        .catch(() => {});
      // Fetch reviews for product
      if (res.data?.id) {
        setLoadingReviews(true);
        reviewsApi.getByProduct(res.data.id)
          .then(rRes => setReviews(rRes.data))
          .catch(() => {})
          .finally(() => setLoadingReviews(false));
      }
    }).catch(() => { if (!initial) setNotFound(true); });
  }, [slug, initial]);

  const discount = product?.discountPrice && product.discountPrice < product.price
    ? Math.round((1 - product.discountPrice / product.price) * 100)
    : null;
  const effectivePrice = product ? (product.discountPrice ?? product.price) : 0;
  const availability = product ? productAvailability(product) : 'InStock';
  // Only In Stock can be ordered online; TBA, Call for price and Upcoming show their label instead.
  const canOrder = availability === 'InStock' && !!product; // the stock count never blocks ordering
  const mainImageUrl = product?.images[selectedImageIdx]?.imageUrl ?? product?.primaryImageUrl;
  const imageCount = product?.images.length ?? 0;
  const imageSwipe = useSwipe(
    () => imageCount > 1 && setSelectedImageIdx(i => (i - 1 + imageCount) % imageCount),
    () => imageCount > 1 && setSelectedImageIdx(i => (i + 1) % imageCount),
  );

  const handleAddToCart = () => {
    if (!product || !canOrder) return;
    const listDto: ProductListDto = {
      id: product.id, name: product.name, slug: product.slug,
      price: product.price, discountPrice: product.discountPrice,
      primaryImageUrl: product.primaryImageUrl, stock: product.stock, availability: product.availability,
      isFeatured: product.isFeatured, categoryName: product.categoryName,
      brandName: product.brandName,
    };
    addItem(listDto, quantity, 'product_detail');
    toast.success(messages.addedToCart(product.name));
  };

  const handleOrderNow = () => {
    if (!product || !canOrder) return;
    const listDto: ProductListDto = {
      id: product.id, name: product.name, slug: product.slug,
      price: product.price, discountPrice: product.discountPrice,
      primaryImageUrl: product.primaryImageUrl, stock: product.stock, availability: product.availability,
      isFeatured: product.isFeatured, categoryName: product.categoryName,
      brandName: product.brandName,
    };
    orderItem(listDto, quantity, 'product_detail_order_now');
    router.push('/checkout');
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!product) return;
    if (!isAuthenticated) {
      router.push(`/auth/login?returnTo=${encodeURIComponent(`/products/${product.slug}`)}`);
      return;
    }
    setSubmittingReview(true);
    try {
      const res = await reviewsApi.add(product.id, {
        rating: reviewRating,
        comment: reviewComment.trim() || undefined,
      });
      toast.success(tr('Thank you! Your review has been submitted.'));
      setReviewComment('');
      setProduct(prev => prev ? { ...prev, averageRating: res.data.averageRating, reviewCount: res.data.reviewCount } : null);
      setReviews(prev => {
        const filtered = prev.filter(r => r.id !== res.data.review.id && r.userId !== res.data.review.userId);
        return [res.data.review, ...filtered];
      });
    } catch {
      toast.error(tr('Failed to submit review. Please try again.'));
    } finally {
      setSubmittingReview(false);
    }
  };

  const priceText = effectivePrice > 0 ? formatTaka(effectivePrice, locale) : messages.callForPrice;
  const whatsAppUrl = useWhatsAppMessage(
    product && t.whatsAppText(product.name, priceText, absoluteUrl(localizePath(productPath(product.slug), locale))),
  );

  if (notFound) {
    return (
      <div className={styles.detailPage}>
        <div className="container" style={{ padding: '80px 0', textAlign: 'center' }}>
          <h2>{messages.notFound.title}</h2>
          <p className="text-muted">{messages.notFound.body}</p>
          <Link href="/products" className="btn btn-primary" style={{ marginTop: 16 }}>{messages.notFound.action}</Link>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className={styles.detailPage}>
        <div className="container">
          <Skeleton width="40%" height="1rem" style={{ marginBottom: 24 }} />
          <div className={styles.productSection}>
            <div className={styles.gallery}>
              <Skeleton height="420px" radius="var(--radius-lg)" />
            </div>
            <div className={styles.info}>
              <Skeleton width="30%" height="1.4rem" style={{ marginBottom: 16 }} />
              <Skeleton width="80%" height="1.8rem" style={{ marginBottom: 16 }} />
              <Skeleton width="50%" height="1rem" style={{ marginBottom: 20 }} />
              <Skeleton width="40%" height="2.2rem" style={{ marginBottom: 20 }} />
              <Skeleton width="100%" height="46px" radius="var(--radius-md)" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  const warranty = productWarranty(product);

  return (
    <div className={`${styles.detailPage} ${styles.hasBuyBar}`}>
      <div className="container">
        {/* Breadcrumb */}
        <nav className={styles.breadcrumb}>
          <Link href="/">{messages.nav.home}</Link>
          <ChevronRight size={12} />
          <Link href="/products">{messages.nav.products}</Link>
          <ChevronRight size={12} />
          <Link href={`/products?category=${product.categorySlug}`}>{tr(product.categoryName)}</Link>
          <ChevronRight size={12} />
          <span>{product.name}</span>
        </nav>

        {/* Product Section */}
        <div className={styles.productSection}>
          {/* Gallery */}
          <div className={styles.gallery}>
            <div className={styles.mainImage} {...imageSwipe}>
              {mainImageUrl ? (
                <Image src={getImageUrl(mainImageUrl)!} alt={product.name} fill preload sizes="(max-width: 900px) 100vw, 50vw" style={{ objectFit: 'cover' }} />
              ) : (
                <div className={styles.imagePlaceholder}>
                  <Zap size={64} />
                  <span>{tr('Product image')}</span>
                </div>
              )}
              {discount && <span className={`badge badge-success ${styles.discountBadge}`}>-{discount}%</span>}
            </div>
            {product.images.length > 1 && (
              <div className={styles.thumbnails}>
                {product.images.map((img, i) => (
                  <button key={img.id} className={`${styles.thumbnail} ${i === selectedImageIdx ? styles.thumbActive : ''}`}
                    onClick={() => setSelectedImageIdx(i)} aria-label={t.image(i + 1)} aria-pressed={i === selectedImageIdx}>
                    <Image src={getImageUrl(img.imageUrl)!} alt="" fill sizes="70px" style={{ objectFit: 'cover' }} />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Info */}
          <div className={styles.info}>
            <h1 className={styles.productName}>{product.name}</h1>

            <div className={styles.priceSection}>
              <span className={styles.currentPrice}>{priceText}</span>
              {discount && (
                <>
                  <span className={styles.originalPrice}>{formatTaka(product.price, locale)}</span>
                  <span className={styles.saveBadge}>{t.save(formatTaka(product.price - effectivePrice, locale))}</span>
                </>
              )}
            </div>

            <div className={styles.stockRow}>
              <span className={canOrder ? styles.inStock : availability === 'OutOfStock' ? styles.outOfStock : styles.notOrderable}>
                {canOrder && <Check size={15} aria-hidden />} {messages.availability[availability]}
              </span>
              <span className={styles.warranty}>
                <ShieldCheck size={15} aria-hidden /> {warranty ? t.warranty(warranty.count, warranty.unit) : t.officialWarranty}
              </span>
              {product.reviewCount > 0 && (
                <span className={styles.rating}>
                  <Star size={15} fill="currentColor" aria-hidden /> {product.averageRating.toFixed(1)} ({t.reviews(product.reviewCount)})
                </span>
              )}
            </div>

            {/* On phones, ordering moves to the bar fixed at the bottom of the screen. */}
            <div className={styles.actions}>
              {availability === 'CallForPrice' ? (
                <a href="tel:+8801329661250" className={styles.orderNowBtn}><Phone size={18} aria-hidden /> {messages.nav.call}</a>
              ) : (
                <>
                  <div className={styles.quantityControl} role="group" aria-label={t.quantity}>
                    <button type="button" onClick={() => setQuantity(q => Math.max(1, q - 1))} disabled={!canOrder} aria-label={t.less}><Minus size={16} /></button>
                    <span aria-live="polite">{quantity}</span>
                    <button type="button" onClick={() => setQuantity(q => q + 1)} disabled={!canOrder} aria-label={t.more}><Plus size={16} /></button>
                  </div>
                  <button type="button" className={styles.addToCartBtn} onClick={handleAddToCart} disabled={!canOrder}>
                    <ShoppingCart size={18} aria-hidden /> {messages.addToCart}
                  </button>
                  <button type="button" className={`${styles.orderNowBtn} ${styles.desktopOnly}`} onClick={handleOrderNow} disabled={!canOrder}>
                    {canOrder ? messages.order : messages.availability[availability]}
                  </button>
                </>
              )}
              <a href={whatsAppUrl} target="_blank" rel="noopener noreferrer" className={`${styles.whatsAppLink} ${styles.desktopOnly}`}>
                <Image src="/wa.png" alt="" width={22} height={22} /> {t.askWhatsApp}
              </a>
            </div>

            {product.shortDescription && <p className={styles.shortDesc}>{product.shortDescription}</p>}

            <div className={styles.delivery}>
              <h2 className={styles.deliveryTitle}><Truck size={17} aria-hidden /> {t.delivery}</h2>
              <dl>
                <div><dt>{t.insideDhaka}</dt><dd>{rates && `${formatTaka(rates.insideDhaka, locale)} · `}{t.days(3)}</dd></div>
                <div><dt>{t.outsideDhaka}</dt><dd>{rates && `${formatTaka(rates.outsideDhaka, locale)} · `}{t.days(7)}</dd></div>
              </dl>
              <p>{rates ? t.chargePerOrder : t.chargeByPhone}</p>
              <p><RefreshCw size={14} aria-hidden /> {t.returns}</p>
            </div>

            <ProductBannerSection productNotes={product.notes} initial={notices} />

            <p className={styles.productMeta}>
              <Link href={`/products?brand=${product.brandSlug}`}>{product.brandName}</Link>
              <Link href={`/products?category=${product.categorySlug}`}>{tr(product.categoryName)}</Link>
              {product.sku && <span>SKU: {product.sku}</span>}
            </p>
          </div>
        </div>

        {/* Tabs */}
        <div className={styles.tabs}>
          <div className={styles.tabHeaders}>
            {(['description', 'specs', 'reviews'] as const).map(tab => (
              <button key={tab} className={`${styles.tab} ${activeTab === tab ? styles.tabActive : ''}`}
                onClick={() => setActiveTab(tab)}>
                {tab === 'description' ? t.description : tab === 'specs' ? t.specs : `${t.reviewsTab} (${product.reviewCount})`}
              </button>
            ))}
          </div>
          <div className={styles.tabContent}>
            {activeTab === 'description' && (
              <div className={styles.description}>
                <RichTextContent html={product.description ?? ''} className={styles.richContent} />
              </div>
            )}
            {activeTab === 'specs' && (
              <div className={styles.specsTable}>
                {product.specifications && product.specifications.length > 0 ? (
                  product.specifications.map(spec => (
                    <div key={spec.id || `${spec.key}-${spec.value}`} className={styles.specRow}>
                      <span className={styles.specKey}>{spec.key}</span>
                      <RichTextContent html={spec.value} className={`${styles.specVal} ${styles.richContent}`} />
                    </div>
                  ))
                ) : (
                  <p className="text-muted" style={{ padding: '20px 0', textAlign: 'center' }}>
                    {t.noSpecs}
                  </p>
                )}
              </div>
            )}
            {activeTab === 'reviews' && (
              <div className={styles.reviews}>
                <div className={styles.reviewsContainer}>
                  {/* Reviews Summary */}
                  <div className={styles.reviewsSummaryCard}>
                    <div className={styles.scoreBig}>
                      {product.averageRating > 0 ? product.averageRating.toFixed(1) : '0.0'}
                    </div>
                    <div className={styles.scoreInfo}>
                      <div className={styles.summaryStars}>
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star
                            key={i}
                            size={18}
                            fill={i < Math.round(product.averageRating) ? 'currentColor' : 'none'}
                          />
                        ))}
                      </div>
                      <div className={styles.summaryCount}>
                        {t.reviews(product.reviewCount)}
                      </div>
                    </div>
                  </div>

                  {/* Submit review Form / Prompt */}
                  {isAuthenticated ? (
                    <form onSubmit={handleSubmitReview} className={styles.reviewFormCard}>
                      <h3 className={styles.formTitle}>{tr('Write a review')}</h3>
                      <div className={styles.ratingPicker}>
                        <label className={styles.ratingPickerLabel}>{tr('Your rating:')}</label>
                        <div className={styles.interactiveStars}>
                          {Array.from({ length: 5 }).map((_, i) => {
                            const starValue = i + 1;
                            const active = starValue <= (hoverRating ?? reviewRating);
                            return (
                              <button
                                key={i}
                                type="button"
                                className={`${styles.starBtn} ${active ? styles.starBtnActive : ''}`}
                                onMouseEnter={() => setHoverRating(starValue)}
                                onMouseLeave={() => setHoverRating(null)}
                                onClick={() => setReviewRating(starValue)}
                                aria-label={tr(RATING_LABELS[starValue])}
                              >
                                <Star size={24} fill={active ? 'currentColor' : 'none'} />
                              </button>
                            );
                          })}
                          <span className={styles.ratingTextBadge}>
                            {tr(RATING_LABELS[hoverRating ?? reviewRating])}
                          </span>
                        </div>
                      </div>

                      <textarea
                        className={styles.reviewTextarea}
                        placeholder={tr('What did you think of this product?')}
                        value={reviewComment}
                        onChange={e => setReviewComment(e.target.value)}
                        rows={3}
                      />

                      <button
                        type="submit"
                        className={styles.reviewSubmitBtn}
                        disabled={submittingReview}
                      >
                        {submittingReview ? tr('Submitting…') : tr('Submit review')}
                      </button>
                    </form>
                  ) : (
                    <div className={styles.loginPromptCard}>
                      <p>{tr('Sign in to rate this product.')}</p>
                      <Link
                        href={`/auth/login?returnTo=${encodeURIComponent(`/products/${product.slug}`)}`}
                        className="btn btn-primary btn-sm"
                      >
                        {tr('Sign in')}
                      </Link>
                    </div>
                  )}

                  {/* Reviews List */}
                  <div className={styles.reviewsList}>
                    {loadingReviews ? (
                      <p className="text-muted" style={{ textAlign: 'center', padding: '20px 0' }}>
                        {tr('Loading reviews…')}
                      </p>
                    ) : reviews.length > 0 ? (
                      reviews.map(r => (
                        <div key={r.id} className={styles.reviewItem}>
                          <div className={styles.reviewItemHeader}>
                            <div className={styles.reviewerProfile}>
                              <div className={styles.reviewerAvatar}>
                                {r.userName.charAt(0).toUpperCase()}
                              </div>
                              <div>
                                <div className={styles.reviewerName}>{r.userName}</div>
                                <div className={styles.reviewDate}>
                                  {new Date(r.createdAt).toLocaleDateString(undefined, {
                                    year: 'numeric',
                                    month: 'short',
                                    day: 'numeric',
                                  })}
                                </div>
                              </div>
                            </div>
                            <div className={styles.reviewItemStars}>
                              {Array.from({ length: 5 }).map((_, i) => (
                                <Star
                                  key={i}
                                  size={15}
                                  fill={i < r.rating ? 'currentColor' : 'none'}
                                />
                              ))}
                            </div>
                          </div>
                          {r.comment && <p className={styles.reviewItemComment}>{r.comment}</p>}
                        </div>
                      ))
                    ) : (
                      <div className={styles.emptyReviews}>
                        {tr('No reviews yet. Be the first to review this product.')}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Related Products */}
        {related.length > 0 && <section style={{ marginTop: 64 }}>
          <div className="section-header">
            <div>
              <h2>{t.related}</h2>
            </div>
          </div>
          <div className="grid-5">
            {related.map((p, i) => (
              <ProductCard key={p.id} product={p} index={i} />
            ))}
          </div>
        </section>}
      </div>

      {/* Phone only. data-buy-bar hides the site's bottom menu (globals.css). */}
      <div className={styles.buyBar} data-buy-bar>
        <a href={whatsAppUrl} target="_blank" rel="noopener noreferrer" className={styles.buyBarIcon}>
          <Image src="/wa.png" alt="" width={24} height={24} /><span>WhatsApp</span>
        </a>
        <Link href="/cart" className={styles.buyBarIcon} aria-label={messages.viewCart}>
          <span className={styles.buyBarCart}>
            <ShoppingCart size={22} aria-hidden />
            {mounted && count() > 0 && <span className={styles.buyBarCount}>{count()}</span>}
          </span>
          <span>{messages.nav.cart}</span>
        </Link>
        {availability === 'CallForPrice' ? (
          <a href="tel:+8801329661250" className={styles.buyBarOrder}><Phone size={18} aria-hidden /> {messages.nav.call}</a>
        ) : (
          <button type="button" className={styles.buyBarOrder} onClick={handleOrderNow} disabled={!canOrder}>
            {canOrder ? messages.order : messages.availability[availability]}
          </button>
        )}
      </div>
    </div>
  );
}
