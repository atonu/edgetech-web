'use client';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ShoppingCart, Star, Heart, Zap, Check, AlertOctagon, ArrowRight } from 'lucide-react';
import { useState } from 'react';
import { motion } from 'framer-motion';
import { useCartStore } from '@/store/useCartStore';
import { ProductListDto, productAvailability, AVAILABILITY_LABELS } from '@/lib/api';
import toast from 'react-hot-toast';
import { getImageUrl } from '@/lib/imageUrl';
import { trackSelectItem } from '@/lib/gtm';
import styles from './ProductCard.module.css';

interface Props { product: ProductListDto; index?: number; }

export default function ProductCard({ product, index = 0 }: Props) {
  const router = useRouter();
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const [wishlisted, setWishlisted] = useState(false);
  const { addItem } = useCartStore();

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ x: y * 12, y: -x * 12 });
  };
  const handleMouseLeave = () => setTilt({ x: 0, y: 0 });

  const handleAddToCart = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!canOrder) return;
    addItem(product, 1, 'product_card');
    toast.success(`${product.name} added to cart!`);
  };

  const handleOrderNow = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!canOrder) return;
    addItem(product, 1, 'product_card_order_now');
    router.push('/checkout');
  };

  const discount = product.discountPrice
    ? Math.round((1 - product.discountPrice / product.price) * 100)
    : null;

  const effectivePrice = product.discountPrice ?? product.price;
  const availability = productAvailability(product);
  const isOutOfStock = availability === 'OutOfStock';
  // Only In Stock can be ordered online; TBA, Call for price and Upcoming show their label instead.
  const canOrder = availability === 'InStock' && product.stock > 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: index * 0.06 }}
    >
      <Link href={`/products/${product.slug}`} onClick={() => trackSelectItem(product, index)}>
        <div
          className={styles.card}
          onMouseMove={handleMouseMove}
          onMouseLeave={handleMouseLeave}
          style={{ transform: `perspective(1000px) rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)` }}
        >
          {/* Image */}
          <div className={styles.imageWrap}>
            {product.primaryImageUrl ? (
              <Image
                src={getImageUrl(product.primaryImageUrl)!}
                alt={product.name}
                fill
                sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                style={{ objectFit: 'cover' }}
                className={styles.image}
              />
            ) : (
              <div className={styles.imagePlaceholder}>
                <Zap size={40} />
              </div>
            )}

            {/* Out of Stock Overlay on Image */}
            {isOutOfStock && (
              <div className={styles.outOfStockOverlay}>
                <AlertOctagon size={24} />
                <span>Out of Stock</span>
              </div>
            )}

            {/* Badges */}
            <div className={styles.badges}>
              {product.isFeatured && <span className="badge badge-primary">Featured</span>}
              {discount && <span className="badge badge-success">-{discount}%</span>}
              {isOutOfStock && <span className="badge badge-error">Sold Out</span>}
            </div>

            {/* Wishlist */}
            <button
              className={`${styles.wishlistBtn} ${wishlisted ? styles.wishlisted : ''}`}
              onClick={(e) => { e.preventDefault(); e.stopPropagation(); setWishlisted(!wishlisted); }}
              aria-label="Add to Wishlist"
            >
              <Heart size={16} fill="none" stroke="currentColor" strokeWidth={2} />
            </button>

            {/* Quick Actions: Add to Cart & Order Now - Aligned to bottom of image container */}
            <div className={styles.cardActions}>
              <button
                className={`${styles.actionBtn} ${styles.addToCartBtn}`}
                onClick={handleAddToCart}
                disabled={!canOrder}
              >
                <ShoppingCart size={13} />
                Add to Cart
              </button>
              <button
                className={`${styles.actionBtn} ${styles.orderNowBtn}`}
                onClick={handleOrderNow}
                disabled={!canOrder}
              >
                Order Now
                <ArrowRight size={13} />
              </button>
            </div>
          </div>

          {/* Info */}
          <div className={styles.info}>
            <div className={styles.meta}>
              <span className={styles.brand}>{product.brandName}</span>
              <span className={styles.category}>{product.categoryName}</span>
            </div>

            <h3 className={styles.name}>{product.name}</h3>

            <div className={styles.stars}>
              {Array.from({ length: 5 }).map((_, i) => {
                const filled = i < Math.round(product.averageRating ?? 0);
                return (
                  <Star
                    key={i}
                    size={12}
                    className={filled ? styles.starFilled : styles.starEmpty}
                    fill={filled ? 'currentColor' : 'none'}
                  />
                );
              })}
              {(product.reviewCount ?? 0) > 0 && (
                <span className={styles.ratingCount}>
                  {(product.averageRating ?? 0).toFixed(1)} ({product.reviewCount})
                </span>
              )}
            </div>

            <div className={styles.pricing}>
              <span className={styles.price}>৳{effectivePrice.toLocaleString()}</span>
              {product.discountPrice && (
                <span className={styles.original}>৳{product.price.toLocaleString()}</span>
              )}
            </div>

            {/* Availability */}
            <div className={styles.stockStatus}>
              {availability === 'InStock' ? (
                <span className={styles.inStockText}><Check size={12} /> {AVAILABILITY_LABELS.InStock}</span>
              ) : (
                <span className={isOutOfStock ? styles.outOfStockText : styles.notOrderableText}>● {AVAILABILITY_LABELS[availability]}</span>
              )}
            </div>
          </div>

          {/* Glow border on hover */}
          <div className={styles.glowBorder} />
        </div>
      </Link>
    </motion.div>
  );
}
